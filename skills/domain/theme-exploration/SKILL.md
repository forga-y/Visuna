---
name: theme-exploration
description: Visuna 摄影主题自主预研方法论：从灵感参考图解构三层九维 Visual DNA、推演三机位分镜并执行光学一致性审校。
tags: [photography, visual-dna, multi-camera, rd-lab]
tools: [rd_extract_dna, rd_derive_shots, rd_trial_shoot]
---

# 主题预研探索方法论（Theme Exploration）

## 适用场景

当摄影总监提供课题名、分类与参考底片，希望快速生成一套可校准的三机位摄影样册草案时激活本技能。

## 不可破坏的领域边界

1. **参考图主体解耦**：只提取光影、构图、材质、服装廓形与色彩比例，严禁保留原图人物五官骨相。
2. **反空泛护栏**：严禁使用「高级感 / 电影感 / 氛围感 / 大片感 / 8K / masterpiece」等无物理指向词汇；必须写清焦段、光圈、光线时钟位、光比与 60/30/10 色彩配比。
3. **诚实审校标注**：当工具返回 `executionMode = fallback` 或 `review_source = structured_fallback` 时，必须如实标注未经过真实模型审校，不得伪造「核验通过」。
4. **人工门禁**：所有探索产物仅进入「预研会话校准」，未经摄影总监复核确认不得直接上架。

## 标准执行工序

1. 调用 `rd_extract_dna` 解构参考图，产出三层九维 `visual_dna` 与初始三机位分镜。
2. 调用 `rd_derive_shots`，基于 `visual_dna` 复推 `full`（35mm 全景）、`half`（85mm 半身）、`macro`（90mm 微距）三机位，确保共享一致光比与色系。
3. 对最具代表性的机位调用 `rd_trial_shoot` 执行光学与主次锚点自洽审校。
4. 汇总建议课题名、推荐理由与机位数量，交付人工复核。
