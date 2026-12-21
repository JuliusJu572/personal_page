import { recordEvent } from '../lib/events'
import { useState } from 'react'
import styles from './copilotPreviewSection.module.css'

type ScenarioId = 'meeting' | 'defense' | 'screen' | 'transcript'

interface Scenario {
  id: ScenarioId
  label: string
  badge: string
  shortcut: string
  model: string
  latency: string
  inputTitle: string
  inputMeta: string
  inputLines: Array<{ speaker?: string; time?: string; text: string; highlight?: boolean }>
  outputTitle: string
  summary: string
  points: Array<{ title: string; detail: string }>
  followUps: string[]
}

const SCENARIOS: Scenario[] = [
  {
    id: 'meeting',
    label: '会议协作',
    badge: 'Meeting Copilot',
    shortcut: 'Cmd / Ctrl + L',
    model: '会议示例',
    latency: '已整理',
    inputTitle: '实时会议语音捕获（双通道）',
    inputMeta: '已关联知识库：Q3 产品路线图.md',
    inputLines: [
      {
        speaker: '对方发言',
        time: '14:18:04',
        text: '我们如果把多端同步放到 Q3 迭代，客户端存储迁移会不会影响现有的离线可用性？',
        highlight: true,
      },
      {
        speaker: '知识库命中',
        time: '示例资料',
        text: '《Q3 产品路线图》§3.2：采用本地 SQLite 优先写入 + 增量游标同步，断网仍可完整读写。',
      },
    ],
    outputTitle: 'AI 实时思路与回应要点',
    summary: '建议从「离线优先架构 + 灰度迁移机制」两层回应，直接消除兼容性顾虑：',
    points: [
      {
        title: '离线可用性零降级',
        detail: '客户端继续以本地 SQLite 为主写入源，网络恢复后按增量游标后台同步，断网场景下读写无感知。',
      },
      {
        title: '平滑迁移与回滚方案',
        detail: '首周仅对 10% 内部空间开启双写校验，保留旧表只读快照 14 天，异常可秒级切回。',
      },
      {
        title: '排期建议',
        detail: '同步核心预计 2 周研发 + 1 周弱网压测，可稳妥落入 Q3 首个版本窗口。',
      },
    ],
    followUps: ['弱网冲突合并策略是什么？', '存量用户首次迁移耗时多久？'],
  },
  {
    id: 'defense',
    label: '学术答辩',
    badge: 'Academic Defense',
    shortcut: 'Cmd / Ctrl + L',
    model: '演练示例',
    latency: '已整理',
    inputTitle: '评审提问实时转写',
    inputMeta: '已注入论文全文与实验附录',
    inputLines: [
      {
        speaker: '评审老师',
        time: '10:32:19',
        text: '表 3 中你的模型在长尾类别上 F1 提升了 4.6%，请解释这个增益主要来自特征重加权还是数据增强？',
        highlight: true,
      },
      {
        speaker: '论文定位',
        time: 'Table 4 · 消融实验',
        text: '仅加特征重加权 +3.1%，仅加对比增强 +1.2%，联合模块 +4.6%（p < 0.01）。',
      },
    ],
    outputTitle: '结构化答辩参考要点',
    summary: '先给定量结论，再结合消融实验（Table 4）拆解贡献来源：',
    points: [
      {
        title: '核心结论先行',
        detail: '4.6% 的长尾 F1 增益中，动态特征重加权贡献占主导（+3.1%），对比数据增强提供互补增益（+1.2%），二者协同带来额外 +0.3%。',
      },
      {
        title: '机制解释',
        detail: '特征重加权在梯度更新阶段直接抑制高频类主导，缓解分类边界向头部类别偏移的问题。',
      },
      {
        title: '可补充图表位置',
        detail: '可顺势引导评审翻至第 14 页消融实验柱状图与 t-SNE 可视化对比。',
      },
    ],
    followUps: ['该方法在更极端不平衡比例（100:1）下是否稳定？', '推理延迟增加了多少？'],
  },
  {
    id: 'screen',
    label: '截屏解题',
    badge: 'Vision & OCR',
    shortcut: 'Cmd / Ctrl + Enter',
    model: '学习示例',
    latency: '已整理',
    inputTitle: '两点局部截屏 · 图表与公式识别',
    inputMeta: '已提取公式与上下文 · 点击穿透开启',
    inputLines: [
      {
        speaker: '屏幕解析',
        time: 'VLM + OCR',
        text: '识别到分布式共识状态机转换图与延迟对比折线：节点数 N=5 时 P99 延迟由 18ms 跃升至 64ms。',
        highlight: true,
      },
      {
        speaker: '关键参数',
        time: 'Batch = 128',
        text: '跨区 RTT = 22ms · 心跳间隔 = 150ms · 同步刷盘开启',
      },
    ],
    outputTitle: '屏幕内容深度解析',
    summary: '图表拐点出现在 N=5 跨可用区多数派确认阶段，关键瓶颈与优化路径如下：',
    points: [
      {
        title: 'P99 跃升原因',
        detail: '多数派写入需等待 3 个节点落盘确认，跨区 RTT（22ms）叠加密集 fsync 造成尾延迟放大。',
      },
      {
        title: '低成本优化方案',
        detail: '引入 Group Commit 批量刷盘与 Pipeline 异步日志复制，可将 P99 稳定压缩回 28ms 内。',
      },
      {
        title: '阅读重点提示',
        detail: '右下角吞吐曲线在 4.2k TPS 处趋平，说明此时网络带宽尚未打满，瓶颈确认为磁盘 IOPS。',
      },
    ],
    followUps: ['如何设计基准测试验证 Group Commit 收益？', '是否适合开启只读副本本地读？'],
  },
  {
    id: 'transcript',
    label: '转写复盘',
    badge: '会议复盘',
    shortcut: '结束 → 回看原句',
    model: '复盘示例',
    latency: '待核对',
    inputTitle: '系统音和麦克风 · 发言时间线',
    inputMeta: '标记原话，回到原句核实分工与期限',
    inputLines: [
      {
        speaker: '系统音',
        time: '09:05:11',
        text: '移动端在等接口定义。周五之前能把字段确认下来吗？',
      },
      {
        speaker: '麦克风',
        time: '09:05:24',
        text: '我今天下午会把 OpenAPI 文档和错误码表放到共享仓库。',
        highlight: true,
      },
      {
        speaker: '系统音',
        time: '09:05:30',
        text: '联调前还得找人核对一遍必填字段，谁来负责？',
      },
    ],
    outputTitle: '复盘草稿',
    summary: '有一项明确的待办，还有两件事需要确认。',
    points: [
      { title: '待办', detail: '今天下午把接口文档和错误码表放到共享仓库。' },
      { title: '期限待确认', detail: '周五前确认字段是提议，讨论中还没有人确认时间。' },
      { title: '负责人待确认', detail: '联调前需要核对必填字段，会上尚未明确负责人。' },
    ],
    followUps: ['哪些字段会影响联调？', '下次同步前要确认什么？'],
  },
]

export function CopilotPreviewSection() {
  const [activeId, setActiveId] = useState<ScenarioId>('meeting')
  const scenario = SCENARIOS.find((item) => item.id === activeId) ?? SCENARIOS[0]

  return (
    <section className={styles.section} aria-labelledby="copilot-preview-heading">
      <div className={styles.header}>
        <span className={styles.eyebrow}>Desktop Copilot Showcase</span>
        <h2 id="copilot-preview-heading" className={styles.title}>
          从会中提问到会后复盘
        </h2>
        <p className={styles.subtitle}>
          切换场景查看示例。人物、数值与回答均为演示内容，不会录音或消耗点数。
        </p>

        <div className={styles.tabs} role="tablist" aria-label="应用场景预览">
          {SCENARIOS.map((item) => {
            const active = item.id === activeId
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={[styles.tab, active ? styles.tabActive : undefined].filter(Boolean).join(' ')}
                onClick={() => {
                  setActiveId(item.id)
                  recordEvent('reviewed', item.id === 'screen' ? 'study' : item.id === 'defense' ? 'practice' : 'meeting', true)
                }}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className={styles.hudShell}>
        <div className={styles.hudChrome}>
          <div className={styles.chromeLeft}>
            <span className={styles.dotRed} />
            <span className={styles.dotAmber} />
            <span className={styles.dotGreen} />
            <span className={styles.hudTitle}>Lucencia Copilot</span>
            <span className={styles.hudBadge}>{scenario.badge}</span>
          </div>
          <div className={styles.chromeRight}>
            <span className={styles.metaPill}>
              <span className={styles.liveDot} />
              穿透就绪
            </span>
            <span className={styles.metaPillMono}>{scenario.model}</span>
            <span className={styles.metaPillMono}>{scenario.latency}</span>
            <kbd className={styles.shortcutBadge}>{scenario.shortcut}</kbd>
          </div>
        </div>

        <div className={styles.hudBody}>
          <div className={styles.contextPane}>
            <div className={styles.paneHeader}>
              <span className={styles.paneTitle}>{scenario.inputTitle}</span>
              <span className={styles.paneMeta}>{scenario.inputMeta}</span>
            </div>

            <div className={styles.streamList}>
              {scenario.inputLines.map((line, index) => (
                <div
                  key={index}
                  className={[
                    styles.streamItem,
                    line.highlight ? styles.streamItemHighlight : undefined,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <div className={styles.streamMeta}>
                    <span className={styles.streamSpeaker}>{line.speaker}</span>
                    <span className={styles.streamTime}>{line.time}</span>
                  </div>
                  <p className={styles.streamText}>{line.text}</p>
                </div>
              ))}
            </div>

            <div className={styles.followUpBox}>
              <div className={styles.followUpLabel}>预判延伸追问</div>
              <div className={styles.followUpChips}>
                {scenario.followUps.map((q) => (
                  <span key={q} className={styles.followUpChip}>
                    {q}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className={styles.responsePane}>
            <div className={styles.paneHeader}>
              <span className={styles.paneTitle}>{scenario.outputTitle}</span>
              <span className={styles.streamingBadge}>示例回答</span>
            </div>

            <p className={styles.responseSummary}>{scenario.summary}</p>

            <div className={styles.pointsList}>
              {scenario.points.map((point, index) => (
                <div key={point.title} className={styles.pointItem}>
                  <span className={styles.pointIndex}>0{index + 1}</span>
                  <div className={styles.pointBody}>
                    <div className={styles.pointTitle}>{point.title}</div>
                    <p className={styles.pointDetail}>{point.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
