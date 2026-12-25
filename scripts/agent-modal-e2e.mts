// AgentExploreModal 浏览器端到端手测（ACT-13 验证）
// 动线：登录 → 管理端主题预研 → AI 探索按钮 → 弹层 → 启动 → SSE 进度 → 完成 → 载入会话
import { chromium } from 'playwright';

const BASE = 'http://localhost:3005';
const results: Array<{ name: string; pass: boolean; detail?: string }> = [];
const ok = (name: string, pass: boolean, detail = '') => {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  // 1. 打开首页并以管理员身份进入（写 localStorage 与 AppContext 持久化键一致）
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.setItem('visuna_is_logged_in', 'true');
    localStorage.setItem('visuna_active_user_id_v2', 'usr_admin_luzhun');
    localStorage.setItem('visuna_user_role_v2', 'admin');
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'scripts/e2e-shot-01-initial.png' });

  const isAdminView = await page.locator('text=工单中心').first().isVisible().catch(() => false);
  ok('页面加载（管理员视角）', isAdminView);

  // 2. 导航到主题预研（侧栏项含副标题文案）
  const rdNav = page
    .locator('button:has-text("主题预研"), [aria-label*="主题预研"]')
    .first();
  if (await rdNav.isVisible().catch(() => false)) {
    await rdNav.click();
    await page.waitForTimeout(1500);
  } else {
    ok('找到主题预研导航', false, '侧栏未找到');
  }
  await page.screenshot({ path: 'scripts/e2e-shot-03-rdlab.png' });

  // 3. 找到「AI 探索」按钮
  const agentBtn = page.locator('button:has-text("AI 探索")').first();
  const agentBtnVisible = await agentBtn.isVisible().catch(() => false);
  ok('「AI 探索」入口按钮可见', agentBtnVisible);
  if (!agentBtnVisible) {
    await browser.close();
    printSummary();
    return;
  }
  await agentBtn.click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'scripts/e2e-shot-04-agent-modal.png' });

  // 4. 弹层打开：填课题名
  const modalTitle = page.locator('[aria-label="AI 自主探索"]');
  ok('弹层打开', await modalTitle.isVisible().catch(() => false));
  const titleInput = page.locator('[aria-label="AI 自主探索"] input[type="text"]').first();
  await titleInput.fill('浏览器手测 · 侘寂晨光');
  const noteInput = page.locator('[aria-label="AI 自主探索"] textarea').first();
  if (await noteInput.isVisible().catch(() => false)) {
    await noteInput.fill('低饱和灰调，单点暖光');
  }

  // 5. 启动探索
  const launchBtn = page.locator('button:has-text("启动探索")').first();
  ok('启动按钮可见', await launchBtn.isVisible().catch(() => false));
  await launchBtn.click();
  await page.waitForTimeout(3000);

  // 6. SSE 进度是否开始流动
  const hasProgress = await page
    .locator('[aria-label="AI 自主探索"] >> text=正在')
    .first()
    .isVisible()
    .catch(() => false);
  const hasRunningText = await page
    .locator('[aria-label="AI 自主探索"] >> text=后台执行')
    .first()
    .isVisible()
    .catch(() => false);
  await page.screenshot({ path: 'scripts/e2e-shot-05-agent-running.png' });
  ok('SSE 进度/运行态显示', hasProgress || hasRunningText, hasProgress ? '进度事件流中' : hasRunningText ? '后台运行提示' : '未见进度');

  // 6.5 生命周期：收起弹层 → 任务条承接 → 回接弹层（验证"关闭不丢失"）
  const minimizeBtn = page.locator('[aria-label="收起（任务继续在后台执行）"]').first();
  if (await minimizeBtn.isVisible().catch(() => false)) {
    await minimizeBtn.click();
    await page.waitForTimeout(600);
    const jobBar = page.locator('[aria-label="AI 探索任务列表"]');
    const jobBarVisible = await jobBar.isVisible().catch(() => false);
    const runningBadge = await page
      .locator('[aria-label="AI 探索任务列表"] >> text=执行中')
      .first()
      .isVisible()
      .catch(() => false);
    ok('收起后任务条承接', jobBarVisible && runningBadge, jobBarVisible ? (runningBadge ? '执行中徽标可见' : '任务条可见') : '任务条未出现');
    await page.screenshot({ path: 'scripts/e2e-shot-05b-minimized.png' });

    // 回接：点「查看进度」重新打开弹层，SSE 继续流动
    const reopenBtn = page.locator('button:has-text("查看进度")').first();
    if (await reopenBtn.isVisible().catch(() => false)) {
      await reopenBtn.click();
      await page.waitForTimeout(2000);
      const reopened = await page
        .locator('[aria-label="AI 自主探索"] >> text=进行中')
        .first()
        .isVisible()
        .catch(() => false);
      ok('任务条回接弹层', reopened);
    } else {
      ok('任务条回接弹层', false, '查看进度按钮未出现');
    }
  } else {
    // 任务可能已经跑完（窗口期很短），不算失败但记录
    ok('收起后任务条承接', false, '收起按钮未出现（任务可能已快速完成）');
  }

  // 7. 轮询等待完成（最长 7 分钟）
  let completed = false;
  for (let i = 0; i < 84; i++) {
    await page.waitForTimeout(5000);
    const doneVisible = await page
      .locator('[aria-label="AI 自主探索"] >> text=探索完成')
      .first()
      .isVisible()
      .catch(() => false);
    const loadBtn = page.locator('button:has-text("载入预研会话")').first();
    if (doneVisible || (await loadBtn.isVisible().catch(() => false))) {
      completed = true;
      break;
    }
    // 弹层被关闭或异常时提前退出
    if (!(await modalTitle.isVisible().catch(() => false))) break;
  }
  await page.screenshot({ path: 'scripts/e2e-shot-06-agent-done.png' });
  ok('探索完成（终态出现）', completed);

  // 8. 点击载入预研会话
  const loadBtn2 = page.locator('button:has-text("载入预研会话")').first();
  if (await loadBtn2.isVisible().catch(() => false)) {
    await loadBtn2.click();
    await page.waitForTimeout(2500);
    await page.screenshot({ path: 'scripts/e2e-shot-07-loaded.png' });
    // 断言优先级：Step 2 面板出现（比 toast 稳定，toast 4s 后消失）
    const step2Active = await page
      .locator('button:has-text("确认视觉方案")')
      .first()
      .isVisible()
      .catch(() => false);
    const toastSeen = await page
      .locator('text=AI 探索产物已载入')
      .first()
      .isVisible()
      .catch(() => false);
    ok('产物载入预研会话（Step 2 或 toast）', step2Active || toastSeen, step2Active ? '步骤条进入第 2 步' : toastSeen ? 'toast 出现' : '均未出现');
  } else {
    ok('产物载入预研会话', false, '未找到载入按钮');
  }

  // 控制台错误检查
  ok('控制台无错误', consoleErrors.length === 0, `${consoleErrors.length} 条错误${consoleErrors.length ? '：' + consoleErrors[0].slice(0, 120) : ''}`);

  await browser.close();
  printSummary();

  function printSummary() {
    const failed = results.filter((r) => !r.pass);
    console.log(`\n===== 手测结果：${results.length - failed.length}/${results.length} 通过 =====`);
    if (failed.length) {
      console.log('失败项：');
      failed.forEach((f) => console.log(`  ✗ ${f.name} — ${f.detail}`));
    }
  }
}

main().catch((err) => {
  console.error('E2E 脚本异常:', err.message);
  process.exit(1);
});
