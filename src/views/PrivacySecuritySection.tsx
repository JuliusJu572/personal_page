import styles from './privacySecuritySection.module.css'

const ITEMS = [
  {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="M9 12l2 2 4-4" />
      </svg>
    ),
    iconClass: styles.iconShield,
    title: '知识卡片按需保存',
    desc: '导入 Markdown、预览公式和生成本地卡片都在浏览器完成。只有确认保存到云端，才将名称与内容上传到账号。',
  },
  {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
    iconClass: styles.iconKey,
    title: '加密网关统一鉴权',
    desc: '所有 AI 推理请求均经由 Lucencia TLS 加密服务网关安全路由与鉴权，用户设备不保存任何上游模型 API Key，降低凭证泄露风险。',
  },
  {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
    ),
    iconClass: styles.iconGlobeSeg,
    title: '清理范围可核对',
    desc: '紧急退出会关闭客户端并清理指定临时项目。已保存的场次、导出的文件和云端卡片需在各自位置删除。',
  },
]

export function PrivacySecuritySection() {
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>隐私与安全架构</h2>
      <p className={styles.subtitle}>查看什么内容会发送，什么内容留在本机</p>
      <div className={styles.grid}>
        {ITEMS.map((item) => (
          <div key={item.title} className={styles.card}>
            <div className={[styles.iconWrap, item.iconClass].join(' ')}>
              {item.icon}
            </div>
            <h3 className={styles.cardTitle}>{item.title}</h3>
            <p className={styles.cardDesc}>{item.desc}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
