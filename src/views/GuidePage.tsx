import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { HomeNavbar } from '../ui/HomeNavbar'
import { HomeFooter } from '../ui/HomeFooter'
import { detectClientOs, type ClientOs } from '../lib/os'
import styles from './guidePage.module.css'

interface ZoomImageState {
  src: string
  alt: string
  caption: string
}

function Section({ id, title, icon, children }: { id?: string; title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={styles.section} id={id}>
      <div className={styles.sectionHeader}>
        {icon && <span className={styles.sectionIcon}>{icon}</span>}
        <h2 className={styles.h2}>{title}</h2>
        <div className={styles.sectionLine} />
      </div>
      {children}
    </section>
  )
}

function SubSection({
  id,
  title,
  badge,
  badgePro,
  children,
}: {
  id?: string
  title: string
  badge?: string
  badgePro?: boolean
  children: React.ReactNode
}) {
  return (
    <div className={styles.subSection} id={id}>
      <div className={styles.subSectionHeader}>
        <h3 className={styles.h3}>{title}</h3>
        {badge && (
          <span className={`${styles.tierTag} ${badgePro ? styles.tierTagPro : ''}`}>{badge}</span>
        )}
      </div>
      {children}
    </div>
  )
}

function Step({ num, title, children }: { num: number; title: string; children: React.ReactNode }) {
  return (
    <div className={styles.step}>
      <div className={styles.stepNum}>{num}</div>
      <div className={styles.stepBody}>
        <h4 className={styles.stepTitle}>{title}</h4>
        {children}
      </div>
    </div>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return <div className={styles.note}>{children}</div>
}

function Warn({ children }: { children: React.ReactNode }) {
  return <div className={styles.warn}>{children}</div>
}

function GuideFigure({
  src,
  alt,
  caption,
  onZoom,
}: {
  src: string
  alt: string
  caption: string
  onZoom: (img: ZoomImageState, origin: HTMLElement) => void
}) {
  return (
    <figure
      className={`${styles.guideFigure} ${styles.guideFigureClickable}`}
      onClick={e => onZoom({ src, alt, caption }, e.currentTarget)}
      role="button"
      tabIndex={0}
      aria-label={`查看大图：${caption}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onZoom({ src, alt, caption }, e.currentTarget)
        }
      }}
    >
      <img className={styles.guideImage} src={src} alt={alt} loading="lazy" />
      <figcaption className={styles.guideCaption}>
        <span>{caption}</span>
        <span className={styles.zoomHint}>点击查看大图 ↗</span>
      </figcaption>
    </figure>
  )
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className={styles.kbd}>{children}</kbd>
}

function PermCard({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className={styles.permCard}>
      <strong>{title}</strong>
      {lines.map((l, i) => (
        <p key={i} className={styles.permText}>{l}</p>
      ))}
    </div>
  )
}

const tocItems = [
  { id: 'task-review', label: '第一次使用' },
  { id: 'install', label: '安装与权限' },
  { id: 'quickstart', label: '会前准备与资料' },
  { id: 'voice-continuous', label: '收音、选段与标记' },
  { id: 'ocr-clipboard', label: '截图、OCR 与粘贴' },
  { id: 'thinking-reading', label: '模型与追问' },
  { id: 'review-cards', label: '复盘与卡片' },
  { id: 'stealth-palette', label: '指令与窗口控制' },
  { id: 'shortcuts', label: '快捷键总览' },
  { id: 'faq', label: '常见问题与额度' },
]

const shortcuts = [
  ['打开指令面板', '搜索当前页面提供的操作', 'P'],
  ['截屏并预览', '发送后由视觉模型分析图片', 'Enter'],
  ['OCR 识别文字', '发送后先识别文字，再由文字模型作答', ';'],
  ['粘贴文字或图片', '在输入框粘贴并核对内容', 'V'],
  ['快捷录系统音', '再次按下时停止并提交已完成的转写', 'L'],
  ['快捷录麦克风', '录入口述问题，再次按下停止并提交', 'K'],
  ['清空快捷录音文字', '清空待发送文字，保留连续时间线', 'Shift+L'],
  ['切换模型预设', '可用预设由当前账号和模型决定', 'I'],
  ['隐藏或恢复', '隐藏窗口后收音会继续', '\\'],
  ['点击穿透', '切换鼠标操作下层窗口的方式', 'M'],
  ['调整大小', '切换窗口边框拉伸模式', 'D'],
  ['移动窗口', '上下左右微调窗口位置', '方向键'],
  ['切换回答', '查看上一条或下一条完整回答', '[ / ]'],
  ['滚动回答', '向上或向下滚动回答区', 'Shift+↑ / ↓'],
  ['清空本场问答', '清除当前对话上下文，保留转写', "'"],
  ['紧急退出', '关闭会话并退出，已保存的记录和文件会保留', 'Shift+E'],
]

export function GuidePage() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<typeof tocItems>([])
  function search(value: string) {
    setQuery(value)
    const key = value.trim().toLowerCase()
    setResults(!key ? [] : tocItems.filter(({ id, label }) =>
      (label + (document.getElementById(id)?.textContent ?? '')).toLowerCase().includes(key)))
  }
  const [activeToc, setActiveToc] = useState<string>('task-review')
  const [shortcutOs, setShortcutOs] = useState<ClientOs>(() => detectClientOs() ?? 'windows')
  const [zoomImage, setZoomImage] = useState<ZoomImageState | null>(null)
  const lightbox = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLElement | null>(null)
  const figure = (name: string, alt: string, caption: string) => (
    <GuideFigure src={`/guide-images/v61/${name}.png`} alt={alt} caption={caption} onZoom={(image, origin) => {
      trigger.current = origin
      setZoomImage(image)
    }} />
  )
  const modKey = shortcutOs === 'mac' ? 'Cmd' : 'Ctrl'

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const sections = tocItems
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null)
    if (sections.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]?.target.id) {
          setActiveToc(visible[0].target.id)
        }
      },
      { rootMargin: '-96px 0px -60% 0px', threshold: 0.05 },
    )

    sections.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const dialog = lightbox.current
    if (!dialog || !zoomImage) {
      trigger.current?.focus({ preventScroll: true })
      trigger.current = null
      return
    }
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.showModal()
    return () => {
      dialog.close()
      document.body.style.overflow = old
    }
  }, [zoomImage])

  return (
    <div className={styles.page}>
      <HomeNavbar />
      <header className={styles.header}>
        <div className={styles.headerBadge}>Windows · macOS 图文教程</div>
        <h1 className={styles.title}>Lucencia 完整使用手册</h1>
        <p className={styles.subtitle}>
          适用于 6.1.0。选择你的系统，查看对应快捷键和操作步骤。截图使用示例账号与模拟资料。
        </p>
        <div className={styles.headerControls}>
          <span className={styles.headerOsLabel}>显示快捷键</span>
          <div className={styles.osToggle} role="group" aria-label="切换本页快捷键操作系统">
            <button
              type="button"
              aria-pressed={shortcutOs === 'mac'}
              className={`${styles.osBtn} ${shortcutOs === 'mac' ? styles.osBtnActive : ''}`}
              onClick={() => setShortcutOs('mac')}
            >
              macOS (Cmd)
            </button>
            <button
              type="button"
              aria-pressed={shortcutOs === 'windows'}
              className={`${styles.osBtn} ${shortcutOs === 'windows' ? styles.osBtnActive : ''}`}
              onClick={() => setShortcutOs('windows')}
            >
              Windows (Ctrl)
            </button>
          </div>
        </div>
      </header>

      <div className={styles.contentLayout}>
        <main className={styles.main}>
          <div role="search" className={styles.search}>
            <input type="search" placeholder="查找功能、快捷键或问题" aria-label="搜索使用手册"
              value={query} onChange={e => search(e.target.value)} />
            {query.trim() && <div aria-live="polite">
              {results.length ? results.map(item => <a key={item.id} href={'#' + item.id}>{item.label}</a>)
                : '没有匹配的章节，请尝试“收音”“卡片”或“额度”。'}
            </div>}
          </div>
          <div className={styles.quickFlowGrid} aria-label="常用任务">
            {[
              ['task-review', '第一次使用', '用样例练习选段和复盘'],
              ['quickstart', '会前准备', '选择收音方式，核对本场资料'],
              ['voice-continuous', '会中提问', '答刚才、选段、暂停与标记'],
              ['review-cards', '会后整理', '导出成果，预览或更新卡片'],
            ].map(([id, title, text], index) => (
              <a key={id} href={'#' + id} className={styles.quickFlowCard}>
                <span className={styles.quickFlowStep}>0{index + 1}</span>
                <span className={styles.quickFlowTitle}>{title}</span>
                <span className={styles.quickFlowDesc}>{text}</span>
              </a>
            ))}
          </div>

          <Section id="task-review" title="第一场，先用本机样例">
            <p className={styles.text}>打开客户端，选「会议」「演练」或「学习」，点「体验示例」。样例使用预设发言和回答，无需登录、收音或消耗点数。</p>
            {figure('first-visit', '客户端首页，右边有三种任务和体验示例入口', '从首页右侧开始，试一场会议。')}
            <Step num={1} title="看清要发送的原话">
              <p className={styles.text}>点「答刚才」，观察面板下方的段数和时间范围。也可以单击发言选择要问的内容，再点「发送选段」。</p>
            </Step>
            <Step num={2} title="从回答回到原句">
              <p className={styles.text}>点发言旁的星号标记，选「结束样例并复盘」。在成果草稿中点「回看原句」，再勾选要导出的内容。样例离开后不会出现在最近场次中。</p>
            </Step>
            {figure('sample', '左侧展示带星标的示例发言，右侧显示预设回答', '示例中没有开启麦克风或系统音。')}
          </Section>

          <Section id="install" title="安装、升级与权限">
            <p className={styles.text}>先到 <Link to="/download">下载页</Link> 选择设备对应的安装包。升级前请结束会话，保存或导出需要的内容。出现系统警告时先核对来源和校验值。</p>
            <div className={styles.permGrid}>
              <PermCard title="Windows 10 / 11 · x64" lines={[
                '下载 Lucencia.Setup.exe，运行安装程序。',
                '6.1.0 的 Windows 安装包未做代码签名。如果公司设备限制安装，请联系设备管理员。',
              ]} />
              <PermCard title="Mac · Apple Silicon" lines={[
                '下载 Lucencia.dmg，打开映像并将应用移到「应用程序」文件夹。',
                '6.1.0 的 Mac 安装包已签名并公证，适用于 Apple 芯片。可以在「关于本机」中确认芯片类型。',
              ]} />
            </div>
            <SubSection title="要用什么，再授权什么">
              <p className={styles.text}>纯文字提问无需收音或屏幕权限。录自己的声音要允许麦克风。Mac 采集系统音或截图时可能需要在「系统设置 → 隐私与安全性」中允许屏幕与系统音频录制。授权后按系统提示重新打开客户端。</p>
              <Note>在首页点「测试两路声音」，播放一段音频并对麦克风说话。分别观察两个电平。自检只在本机进行，没有在线转写或扣点。某一路失败时可以只用可用通道，或改用文字。</Note>
            </SubSection>
          </Section>

          <Section id="quickstart" title="准备一次真实会话">
            <Step num={1} title="登录并选任务">
              <p className={styles.text}>点「浏览器一键快捷登录」，在浏览器确认本次授权后回到客户端。也可直接使用账号密码。会议适合整理待办，演练适合模拟追问，学习适合梳理知识点。场景模板可以单独调整。</p>
            </Step>
            <Step num={2} title="选择收音方式和记录范围">
              <p className={styles.text}>只想打字或发图时选择「纯文字 · 手动采集」。需要连续转写时，按本场需要和账号权益选择系统音、麦克风或双通道。收音前请取得相关人员同意。</p>
              <p className={styles.text}><strong>本次临时</strong> 不生成本地场次记录。<strong>仅留成果</strong> 保存勾选的复盘内容和笔记。<strong>保存完整文字</strong> 还会保留已完成的转写、问答及随问题发送的原文。可按需选择到期清理时间。</p>
            </Step>
            {figure('new-session', '选择会议任务、保留方式、项目和收音自检', '示例账号与额度仅为演示。你可以绑定一个项目，按名称找回相关未决事项。')}
            <Step num={3} title="准备资料，可跳过">
              <p className={styles.text}>点「资料」，粘贴原文或导入 TXT、Markdown、PDF、DOCX。文字提取在本机完成。导入图片进行在线文字识别、点「在线解析摘要」生成摘要，都需要单独确认并会消耗额度。</p>
              <p className={styles.text}>本机按账号、任务和项目区分当前资料。旧版资料可以在未绑定项目的会议中查看。用「存为本地预设」保存常用资料。删除预设后，当前两栏原文仍在，如需移除请另点「清空当前资料」。</p>
            </Step>
            {figure('documents', '会议资料与补充说明分栏编辑，可选择是否引用', '打开右上角的「资料引用」即可启用原文匹配，无需先生成摘要。')}
            <Step num={4} title="确认开始">
              <p className={styles.text}>点「开始会话」。如果使用尚未开始计时的单次券，请核对时长与点数。取消后本次不激活。确认激活后连续计时，暂停收音、隐藏窗口或退出应用都不会暂停计时。</p>
            </Step>
            <Step num={5} title="发送第一个问题">
              <p className={styles.text}>输入具体问题。开启引用并匹配到资料时，可以查看最多三段原文及位置。点「附上引用」随问题发送，点「仅发问题」跳过原文，或点「取消」继续修改。没有匹配时直接发送问题。</p>
            </Step>
            {figure('references', '发送前逐段核对引用，并在三个操作中选择', '核对本次要用的原句。关闭引用只影响后续提问。')}
          </Section>

          <Section id="voice-continuous" title="会中收音、选段与标记">
            <SubSection title="短问题用快捷录音">
              <p className={styles.text}>用 <Kbd>{modKey}+L</Kbd> 录系统音，或用 <Kbd>{modKey}+K</Kbd> 录麦克风。首次开启前需确认。录音时有效语音会发往在线转写服务。</p>
              <Warn>再次按同一快捷键会停止并提交完整转写。没有检测到发言、转写失败或尚未完成时不会自动提交。<Kbd>{modKey}+Shift+L</Kbd> 清空快捷录音待发送文字，连续时间线和已经发出的请求仍保留。</Warn>
            </SubSection>
            <SubSection title="长会议用连续收音">
              <p className={styles.text}>系统音和麦克风按照发言时间排在同一列。单击一句可以多选，双击会直接发送这句。「全部发送」会使用已完成转写的片段，操作前先确认范围。</p>
              <p className={styles.text}>没有手动选择时，「答刚才」在最近 30 秒内寻找完整问题，并带上相邻的必要前文，最多三段。找不到时请等转写完成或手动选段。标记的发言会在复盘中默认选中。</p>
              {figure('speech', '系统音与麦克风交错排列，可以切换音源、暂停或标记', '两路转写和回答均为演示内容。面板下方显示本次提问使用的时间范围。')}
              <p className={styles.text}>收音中可以切换通道或打开设置。需要暂时停止采集时点「暂停收音」。设备休眠后先核对已完成的片段，再继续收音。标有失败或跳过的部分请根据实际情况补充。</p>
            </SubSection>
            <SubSection title="转写预览与术语" badge="本场试验">
              <p className={styles.text}>默认关闭。展开面板顶部的「转写预览与术语」，可以填入参考词，点「本场开启预览」。每段语音完成切分后，参考词会随新片段发送给在线识别服务。识别中的文字只能预览，定稿后才能选段提问。</p>
              <p className={styles.text}>点「关闭并清空术语」后，新片段恢复普通转写。服务未开启预览时仍可收到整段结果。</p>
            </SubSection>
          </Section>

          <Section id="ocr-clipboard" title="截图、OCR 与粘贴">
            <p className={styles.text}>分析图表或界面可按 <Kbd>{modKey}+Enter</Kbd> 截屏，或从指令面板选择区域框选。提取屏幕文字可按 <Kbd>{modKey}+;</Kbd>。也可以在输入框按 <Kbd>{modKey}+V</Kbd> 粘贴文字或图片。</p>
            <p className={styles.text}>检查图片预览，补充具体问题，再点「发送」。范围不对时点「移除图片」重新选择。在线 OCR 识别和后续回答分别计点。</p>
            {figure('attachment', '待发图片和问题在输入区显示，可在发送前移除', '截图和粘贴的图片先预览，点发送后上传。')}
            <Note>剪贴板监听需要在设置中开启。出现候选文字时，可选择发送或关闭提示。处理敏感信息时建议关闭监听。</Note>
          </Section>

          <Section id="thinking-reading" title="模型、追问与重试">
            <p className={styles.text}>在「设置 → AI 模型与场景」选择文本、视觉等模型。部分模型可调整思考模式或强度。常用设置可保存成预设，切换预设后从下一次提问开始使用。</p>
            {figure('settings', '模型与场景设置，包括文字和视觉模型、上下文记忆与追问开关', '模型与可选项由账号当前权益决定，图中为测试配置。')}
            <p className={styles.text}>阅读回答时可以切换到上一条或下一条。点「简短 2 句」「举个例子」等操作会发起新的提问。需要追问建议时，可以对最近一次完整回答点「追问预测」。额外生成会消耗额度。</p>
            <Warn>发送中断时保留原问题或选段。已生成部分可能计点。如果看到「用量待核对」或「上次操作正在处理」，请保留请求号，先在 <Link to="/dashboard">工作台</Link> 核对明细。重新发起的提问可能另行计点。</Warn>
          </Section>

          <Section id="review-cards" title="结束、复盘与复习卡片">
            <Step num={1} title="逐项核对成果">
              <p className={styles.text}>点「结束」进入复盘页。逐项检查原话、类型、负责人和期限，区分建议与已经作出的决定。未确定的事项保留待确认状态。没有来源或转写不完整时，请对照自己的笔记核实。</p>
            </Step>
            {figure('review', '复盘中可编辑待办、回看原句、选择成果和导出', '复盘草稿在本机整理。勾选要导出的条目，按需附上参考回答。')}
            <Step num={2} title="带走需要的内容">
              <p className={styles.text}>「导出复盘」生成 Markdown 文件，「导出卡片」将选中的内容整理成可复习的问题与答案。临时模式请在离开前导出。保留过的场次可以从首页的「场次记录」搜索、编辑或删除。</p>
            </Step>
            <Step num={3} title="在浏览器核对目录和公式">
              <p className={styles.text}>进入 <Link to="/knowledge-cards/editor">知识卡片编辑器</Link>，点「导入 Markdown」。选择目录里的卡片查看内容，支持行内公式与独立公式。按 <Kbd>{modKey}+S</Kbd> 保存到本机。修改会暂存在当前标签页，关页前请先保存或导出。</p>
            </Step>
            {figure('cards', '浏览器左侧编辑 Markdown，右侧选择卡片并预览公式', '导入和公式预览在浏览器本地完成。搜索支持标题、目录和正文。')}
            <Step num={4} title="按需保存到云端">
              <p className={styles.text}>点「预览当前」进入浏览页。选择「保存到云端」，核对名称后确认，才会上传名称和完整 Markdown。修改本地草稿不会自动同步。</p>
              <p className={styles.text}>要更新原卡片，打开云端卡片，点「编辑本地副本」，修改后选「预览并选择更新」。如果另一台设备已更新，出现版本冲突时，点「另存为新卡片」可同时保留两个版本。保存失败时保留草稿，按提示重新登录或重试。</p>
            </Step>
            <Note>再次开始时，主动绑定同名项目可查看未决事项与到期复习内容，逐项排除本场不需要的内容。本机场次、导出文件、浏览器草稿和云端卡片需分别管理。</Note>
          </Section>

          <Section id="stealth-palette" title="指令面板与窗口控制">
            <p className={styles.text}>在客户端按 <Kbd>{modKey}+P</Kbd>，输入「资料」「截图」或「设置」查找指令。用方向键选择、回车执行、Esc 退出。可用指令随当前页面变化。</p>
            {figure('commands', '指令面板提供截屏、OCR、收音、资料和设置等操作', '会话中可从面板打开本场资料和系统设置，返回后仍在原场次。')}
            <p className={styles.text}>按 <Kbd>{modKey}+M</Kbd> 切换点击穿透，按 <Kbd>{modKey}+\</Kbd> 隐藏或恢复窗口。隐藏不等于暂停收音。窗口保护效果因操作系统和共享工具而异，共享前请检查对方能看到的画面。</p>
          </Section>

          <Section
            id="shortcuts"
            title="快捷键总览"
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M10 8V5a2 2 0 114 0v3" />
                <rect x="4" y="8" width="16" height="12" rx="2" />
                <path d="M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01" />
              </svg>
            }
          >
            <SubSection title={`默认快捷键（${shortcutOs === 'mac' ? 'macOS' : 'Windows'}）`}>
              <div className={styles.shortcutHeaderBar}>
                <p className={styles.text} style={{ margin: 0 }}>
                  部分按键可以在「设置 → 快捷键与系统」中修改。窗口内指令需要客户端获得键盘焦点。
                </p>
                <div className={styles.osToggle} role="group" aria-label="切换快捷键系统">
                  <button
                    type="button"
                    aria-pressed={shortcutOs === 'mac'}
                    className={`${styles.osBtn} ${shortcutOs === 'mac' ? styles.osBtnActive : ''}`}
                    onClick={() => setShortcutOs('mac')}
                  >
                    macOS
                  </button>
                  <button
                    type="button"
                    aria-pressed={shortcutOs === 'windows'}
                    className={`${styles.osBtn} ${shortcutOs === 'windows' ? styles.osBtnActive : ''}`}
                    onClick={() => setShortcutOs('windows')}
                  >
                    Windows
                  </button>
                </div>
              </div>

              <div className={styles.shortcutTable}>
                {shortcuts.map(([action, description, key]) => (
                  <div key={action} className={styles.shortcutRow}>
                    <div className={styles.shortcutAction}>{action}</div>
                    <div className={styles.shortcutDesc}>{description}</div>
                    <div className={styles.shortcutKey}>
                      {modKey}+{key}
                    </div>
                  </div>
                ))}
              </div>

              <Note>
                截图和语音快捷键在正式会话中使用。用 <Kbd>{modKey}+P</Kbd> 可以先查看当前可用的指令。
              </Note>
            </SubSection>
          </Section>

          {/* Section 8: FAQ & Quota */}
          <Section
            id="faq"
            title="常见问题与额度"
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            }
          >
            <div className={styles.faqGrid}>
              <div className={styles.faqCard}>
                <h4 className={styles.faqQ}>Q1. macOS 连续监听没收到麦克风声音，或点击麦克风无反应怎么办？</h4>
                <p className={styles.faqA}>
                  检查系统权限和麦克风设备。确认选择「双通道」或「麦克风」，说一句话观察电平。若授权后仍无声，请重启客户端再试。也可仅用系统音或纯文字继续。
                </p>
              </div>

              <div className={styles.faqCard}>
                <h4 className={styles.faqQ}>Q2. 为什么我按系统截图或开启屏幕共享时，画面里看不到 Lucencia？</h4>
                <p className={styles.faqA}>
                  系统可能启用了窗口保护。不同录屏工具和系统版本的表现会有差异，请在实际共享环境下预览，必要时隐藏客户端。
                </p>
              </div>

              <div className={styles.faqCard}>
                <h4 className={styles.faqQ}>Q3. 突然点不动 Lucencia 里面的按钮了是怎么回事？</h4>
                <p className={styles.faqA}>
                  可能是按到了 <Kbd>{modKey}</Kbd>+<Kbd>M</Kbd> 进入了<strong>点击穿透模式</strong>（鼠标会穿透浮窗直接点到底层桌面）。再按一次 <Kbd>{modKey}</Kbd>+<Kbd>M</Kbd> 即可退出穿透并恢复按钮点击。
                </p>
              </div>

              <div className={styles.faqCard}>
                <h4 className={styles.faqQ}>Q4. 周额度和月额度怎么刷新？</h4>
                <p className={styles.faqA}>
                  按北京时间，每周一重置周额度，每月 1 日重置周、月额度。周额度用完后，在月上限内仍可使用可用的基础模型。达到月上限后请等待重置。单次权益单独计时计点，确认激活后无法暂停。最新余额、消费明细和下次重置时间见 <Link to="/dashboard">工作台</Link>。
                </p>
              </div>

              <div className={styles.faqCard}>
                <h4 className={styles.faqQ}>Q5. 紧急退出会删除什么？</h4>
                <p className={styles.faqA}>
                  按 <Kbd>{modKey}</Kbd>+<Kbd>Shift</Kbd>+<Kbd>E</Kbd> 隐藏窗口并退出当前连接，清理指定临时字段。已保存场次请在本地记录中删除，导出文件、浏览器草稿和云端卡片需要分别管理。
                </p>
              </div>
              <div className={styles.faqCard}>
                <h4 className={styles.faqQ}>Q6. 已付款但额度没有更新，怎么办？</h4>
                <p className={styles.faqA}>请在 <Link to="/dashboard">工作台</Link> 查看订单和权益。如果查单暂时失败，请稍后重试。没有确认结果前请勿重复付款。需要帮助时保留订单号。</p>
              </div>
            </div>

            <div className={styles.ending} style={{ marginTop: 32 }}>
              <p className={styles.endingText}>从一场本机样例开始</p>
              <p className={styles.endingSub}>体验完整流程后，再决定是否登录和开启收音。</p>
              <div className={styles.ctaWrap}>
                <Link to="/download" className={styles.ctaBtn}>下载最新客户端</Link>
                <Link to="/pricing" className={styles.ctaSecondaryBtn}>查看套餐与模型</Link>
              </div>
            </div>
          </Section>
        </main>

        <aside className={styles.tocAside} aria-label="页面目录">
          <nav className={styles.toc}>
            <div className={styles.tocTitle}>本页目录</div>
            {tocItems.map((item) => (
              <a
                key={item.id}
                className={`${styles.tocLink} ${activeToc === item.id ? styles.tocActive : ''}`}
                href={`#${item.id}`}
                onClick={() => setActiveToc(item.id)}
              >
                <span className={styles.tocDot} />
                {item.label}
              </a>
            ))}
          </nav>
        </aside>
      </div>

      {zoomImage && (
        <dialog ref={lightbox}
          className={styles.lightboxOverlay}
          onCancel={event => { event.preventDefault(); setZoomImage(null) }}
          onClick={() => setZoomImage(null)}
          aria-label={zoomImage.alt}
        >
          <div className={styles.lightboxInner} onClick={(e) => e.stopPropagation()}>
            <img className={styles.lightboxImg} src={zoomImage.src} alt={zoomImage.alt} />
            <div className={styles.lightboxFooter}>
              <span>{zoomImage.caption}</span>
              <button
                type="button"
                className={styles.lightboxClose}
                onClick={() => setZoomImage(null)}
              >
                关闭 (Esc)
              </button>
            </div>
          </div>
        </dialog>
      )}

      <HomeFooter />
    </div>
  )
}
