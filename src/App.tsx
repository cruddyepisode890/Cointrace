import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Activity, AlertTriangle, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, BarChart3, Blocks, ChevronDown,
  CircleHelp, Cpu, Database, Download, ExternalLink, FileBarChart2, Fingerprint, Gauge, GitFork, Layers3,
  LogOut, Menu, Network, Search, ShieldAlert, Sparkles, Upload, UserRound, Wallet, X,
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Scatter, ScatterChart,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import {
  Background, Controls, MiniMap, ReactFlow, useEdgesState, useNodesState,
  type Edge, type Node,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'

const API = '/api'
const COLORS = ['#28d7c1', '#5a9cff', '#b48cff', '#ffb454', '#ff6988', '#54d8e8', '#7991a8']
const NAV = [
  { section: 'INTELLIGENCE', items: [
    { id: 'Overview', icon: BarChart3 }, { id: 'Wallet Explorer', icon: Wallet },
    { id: 'Network Intelligence', icon: Network }, { id: 'Cluster Analysis', icon: Layers3 },
    { id: 'Anomaly Detection', icon: ShieldAlert },
  ] },
  { section: 'WORKSPACE', items: [
    { id: 'Model Laboratory', icon: Cpu }, { id: 'Dataset Manager', icon: Database },
    { id: 'Investigation Reports', icon: FileBarChart2 },
  ] },
]

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, init)
  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try { message = (await response.json()).detail || message } catch { /* use status message */ }
    throw new Error(message)
  }
  return response.json() as Promise<T>
}

type WalletRow = {
  wallet: string; cluster: number; total_transactions: number; total_volume: number; btc_received: number
  btc_sent: number; avg_tx_value: number; tx_frequency_per_day: number; unique_counterparties: number
  anomaly_score: number; is_anomaly: boolean; pca_x: number; pca_y: number; intelligence?: string
}
type Overview = {
  wallets_analyzed: number; transactions_processed: number; clusters_discovered: number; unusual_wallets: number
  total_volume_btc: number; daily_activity: { day: string; transactions: number; volume_btc: number }[]
  cluster_distribution: { name: string; wallets: number; cluster: number }[]
  recent_activity: { tx_id: string; sender: string; receiver: string; btc_amount: number; timestamp: string }[]
  dataset_name: string; synthetic: boolean
}
type ProfileSession = { name: string; email: string }

function short(value: string, length = 11) { return value.length > length * 2 ? `${value.slice(0, length)}...${value.slice(-5)}` : value }
function btc(value: number, precision = 3) { return `${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: precision })} BTC` }
function clusterName(id: number) { return id < 0 ? 'Noise' : `Cluster ${id + 1}` }
function clusterColor(id: number) { return id < 0 ? '#8592a4' : COLORS[id % COLORS.length] }
function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`panel ${className}`}>{children}</section>
}
function SectionTitle({ eyebrow, title, detail, action }: { eyebrow?: string; title: string; detail?: string; action?: React.ReactNode }) {
  return <div className="section-title"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{detail && <p>{detail}</p>}</div>{action}</div>
}
function Empty({ text = 'No results found' }) { return <div className="empty"><CircleHelp size={18} />{text}</div> }

export default function App() {
  const [page, setPage] = useState('Overview')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [overview, setOverview] = useState<Overview | null>(null)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [health, setHealth] = useState(false)
  const [profile, setProfile] = useState<ProfileSession | null>({ name: 'Investigator', email: '' })
  const [profileOpen, setProfileOpen] = useState(false)
  const reload = useCallback(() => setRefresh(v => v + 1), [])
  useEffect(() => {
    api<Overview>('/overview').then(setOverview).catch(e => setError(e.message))
    api<{ status: string }>('/health').then(() => setHealth(true)).catch(() => setHealth(false))
  }, [refresh])
  const navigate = (id: string) => { setPage(id); setMobileOpen(false); setError('') }
  return <div className="app-shell">
    {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <a className="brand" onClick={() => navigate('Overview')}><span className="brand-mark"><Fingerprint size={22} /></span><span>coin<span className="brand-accent">trace</span><small>BLOCKCHAIN INTELLIGENCE</small></span></a>
      <div className="workspace-chip"><span className="online-dot" /> LIVE WORKSPACE <ChevronDown size={13} /></div>
      <nav>{NAV.map(group => <div className="nav-group" key={group.section}><div className="nav-label">{group.section}</div>{group.items.map(({ id, icon: Icon }) =>
        <button key={id} className={`nav-item ${page === id ? 'active' : ''}`} onClick={() => navigate(id)}><Icon size={17} strokeWidth={1.8} /><span>{id}</span>{id === 'Anomaly Detection' && overview?.unusual_wallets ? <b className="nav-count">{overview.unusual_wallets}</b> : null}</button>)}</div>)}</nav>
      <div className="sidebar-bottom"><button className="analyst-card" onClick={() => navigate('Wallet Explorer')} aria-label="Open Explainable Wallet Intelligence"><div className="analyst-icon"><Sparkles size={16} /></div><div><b>Explainable intelligence</b><span>Patterns, not assumptions.</span></div></button><button className="sidebar-user profile-trigger" onClick={() => setProfileOpen(value => !value)} aria-label="Open profile menu"><div className="avatar">{profile?.name.slice(0, 2).toUpperCase() || 'CT'}</div><div><b>{profile?.name || 'Guest investigator'}</b><span>{profile ? 'Demo session' : 'Not signed in'}</span></div><ChevronDown size={15} /></button></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={19} /></button><div className="breadcrumb">Workspace <span>/</span> <b>{page}</b></div><div className="topbar-right"><span className="api-status"><i className={health ? 'status-dot' : 'status-dot down'} /> API {health ? 'CONNECTED' : 'OFFLINE'}</span><button className="icon-button help-button" title="CoinTrace analyzes behavior only; it does not infer identity or wrongdoing." onClick={() => setError('CoinTrace identifies statistical patterns only. Similarity does not establish common ownership, and unusual activity is not proof of wrongdoing.')}><CircleHelp size={17} /></button><button className="profile-button" onClick={() => setProfileOpen(value => !value)} aria-label={profile ? 'Open profile and sign out' : 'Sign in'} aria-expanded={profileOpen}><span className="avatar small">{profile?.name.slice(0, 2).toUpperCase() || 'CT'}</span><span className="profile-button-label">{profile ? profile.name : 'Sign in'}</span><ChevronDown size={13} /></button></div>
      {profileOpen && <ProfileMenu profile={profile} onSignIn={setProfile} onSignOut={() => { setProfile(null); setProfileOpen(false) }} onClose={() => setProfileOpen(false)} />}
      {profile === null && <div className="signed-out-banner"><UserRound size={14} />Signed out of the local demo profile. Analytics APIs are not protected by authentication.</div>}
      </header>
      <div className="content">
        {error && <div className="error-banner"><AlertTriangle size={17} /><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss"><X size={15} /></button></div>}
        {!overview && !error ? <div className="loading"><span className="loader" /> Loading intelligence workspace…</div> : null}
        {page === 'Overview' && overview && <OverviewPage data={overview} refresh={refresh} />}
        {page === 'Wallet Explorer' && <WalletExplorer refresh={refresh} />}
        {page === 'Network Intelligence' && <NetworkPage refresh={refresh} />}
        {page === 'Cluster Analysis' && <ClusterPage refresh={refresh} />}
        {page === 'Anomaly Detection' && <AnomalyPage refresh={refresh} />}
        {page === 'Model Laboratory' && <LabPage refresh={refresh} />}
        {page === 'Dataset Manager' && <DatasetPage onChange={reload} />}
        {page === 'Investigation Reports' && <ReportsPage overview={overview} />}
      </div>
      <footer className="footer"><span>COINTRACE <i>•</i> BEHAVIORAL PATTERN INTELLIGENCE</span><span>For research & investigative support · Not attribution or proof of wrongdoing</span></footer>
    </main>
  </div>
}

function ProfileMenu({ profile, onSignIn, onSignOut, onClose }: {
  profile: ProfileSession | null
  onSignIn: (profile: ProfileSession) => void
  onSignOut: () => void
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const signIn = (event: React.FormEvent) => {
    event.preventDefault()
    onSignIn({ name: name.trim(), email: email.trim() })
    onClose()
  }
  return <><button className="profile-scrim" aria-label="Close profile menu" onClick={onClose} /><section className="profile-menu" aria-label="Profile menu">
    <div className="profile-menu-heading"><span className="profile-menu-avatar"><UserRound size={17} /></span><div><b>{profile ? profile.name : 'Demo sign in'}</b><small>{profile?.email || 'CoinTrace research workspace'}</small></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={15} /></button></div>
    {profile ? <><div className="profile-menu-note">Signed in to this browser as a demo investigator.</div><button className="profile-action signout-action" onClick={onSignOut}><LogOut size={14} />Sign out</button></> :
      <form className="profile-signin-form" onSubmit={signIn}><label>DISPLAY NAME<input required maxLength={60} value={name} onChange={event => setName(event.target.value)} placeholder="Your name" /></label><label>EMAIL (OPTIONAL)<input type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" /></label><p>This starts a local demo session only; no password or identity verification is configured.</p><button className="profile-action signin-action" type="submit"><UserRound size={14} />Sign in</button></form>}
    <div className="profile-menu-disclaimer">Demo profile state is held in this page only. This does not secure the public API or dataset.</div>
  </section></>
}

function OverviewPage({ data, refresh }: { data: Overview; refresh: number }) {
  const [activityMode, setActivityMode] = useState<'transactions' | 'volume'>('transactions')
  useEffect(() => { void refresh }, [refresh])
  const stats = [
    { label: 'Wallets analyzed', value: data.wallets_analyzed.toLocaleString(), change: 'Distinct addresses observed', icon: Wallet, tone: 'teal' },
    { label: 'Transactions processed', value: data.transactions_processed.toLocaleString(), change: `${btc(data.total_volume_btc)} total observed`, icon: ArrowLeftRight, tone: 'blue' },
    { label: 'Clusters discovered', value: data.clusters_discovered.toString().padStart(2, '0'), change: 'K-Means · scaled behavior', icon: Layers3, tone: 'purple' },
    { label: 'Unusual wallets', value: data.unusual_wallets.toLocaleString(), change: 'Isolation Forest · top 10%', icon: ShieldAlert, tone: 'amber' },
  ]
  return <motion.div className="page-stack" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
    <SectionTitle eyebrow="MONITORING OVERVIEW" title="Behavioral intelligence" detail="A live picture of wallet activity, discovered patterns, and statistical outliers." action={<div className="dataset-badge"><span className="online-dot" />{data.synthetic ? 'DEMO DATA' : 'UPLOADED DATA'} <small>{data.dataset_name}</small></div>} />
    {data.synthetic && <div className="demo-banner"><Sparkles size={15} /> Synthetic demonstration dataset · generated transaction patterns, not on-chain records</div>}
    <div className="stats-grid">{stats.map(({ label, value, change, icon: Icon, tone }) => <Card className="stat-card" key={label}><div className={`stat-icon ${tone}`}><Icon size={18} /></div><span className="stat-label">{label}</span><strong>{value}</strong><span className="stat-foot">{change}</span></Card>)}</div>
    <div className="overview-grid"><Card className="chart-card activity-card"><div className="card-heading"><div><h2>Transaction activity</h2><p>Observed network activity · recent 14-day window</p></div><div className="segmented"><button className={activityMode === 'transactions' ? 'selected' : ''} onClick={() => setActivityMode('transactions')}>Transactions</button><button className={activityMode === 'volume' ? 'selected' : ''} onClick={() => setActivityMode('volume')}>Volume</button></div></div>
      {data.daily_activity.length ? <ResponsiveContainer width="100%" height={250}><AreaChart data={data.daily_activity}><defs><linearGradient id="activityGrad" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#28d7c1" stopOpacity={0.24} /><stop offset="100%" stopColor="#28d7c1" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#1b2836" vertical={false} /><XAxis dataKey="day" tickFormatter={v => v.slice(5)} tickLine={false} axisLine={false} tick={{ fill: '#718096', fontSize: 10 }} /><YAxis tickLine={false} axisLine={false} tick={{ fill: '#718096', fontSize: 10 }} width={42} /><Tooltip contentStyle={{ background: '#101a26', border: '1px solid #263748', borderRadius: 10, color: '#eaf2f8' }} labelStyle={{ color: '#98a9b9' }} formatter={(value: number) => [activityMode === 'transactions' ? value : `${value.toFixed(4)} BTC`, activityMode === 'transactions' ? 'Transactions' : 'Volume']} /><Area type="monotone" dataKey={activityMode === 'transactions' ? 'transactions' : 'volume_btc'} stroke="#28d7c1" strokeWidth={2.2} fill="url(#activityGrad)" activeDot={{ r: 4, fill: '#28d7c1', stroke: '#09111a', strokeWidth: 2 }} /></AreaChart></ResponsiveContainer> : <Empty text="No dated activity available" />}
    </Card>
    <Card className="chart-card distribution-card"><div className="card-heading"><div><h2>Cluster distribution</h2><p>Wallets by behavioral group</p></div><span className="tiny-pill">K-MEANS</span></div><div className="donut-wrap">{data.cluster_distribution.length ? <><ResponsiveContainer width="100%" height={190}><PieChart><Pie data={data.cluster_distribution} dataKey="wallets" nameKey="name" innerRadius={58} outerRadius={80} paddingAngle={4} stroke="none">{data.cluster_distribution.map((entry, i) => <Cell key={entry.name} fill={entry.cluster < 0 ? '#8592a4' : COLORS[i % COLORS.length]} />)}</Pie><Tooltip contentStyle={{ background: '#101a26', border: '1px solid #263748', borderRadius: 10, color: '#eaf2f8' }} /></PieChart></ResponsiveContainer><div className="donut-center"><b>{data.wallets_analyzed}</b><span>WALLETS</span></div></> : <Empty />}</div><div className="legend-list">{data.cluster_distribution.map(x => <div className="legend-row" key={x.name}><i style={{ background: clusterColor(x.cluster) }} /><span>{x.name}</span><b>{x.wallets}</b></div>)}</div></Card></div>
    <Card className="activity-table"><div className="card-heading"><div><h2>Recent observed transactions</h2><p>Latest records in the active dataset</p></div><span className="live-tag"><i className="status-dot" /> DATASET FEED</span></div><div className="table-scroll"><table><thead><tr><th>TRANSACTION</th><th>SENDER</th><th>RECEIVER</th><th>VALUE</th><th>OBSERVED AT</th></tr></thead><tbody>{data.recent_activity.map(tx => <tr key={tx.tx_id}><td><span className="hash-icon"><ArrowLeftRight size={13} /></span><code>{short(tx.tx_id, 9)}</code></td><td className="mono">{short(tx.sender)}</td><td className="mono">{short(tx.receiver)}</td><td className="value-cell">{btc(tx.btc_amount, 5)}</td><td className="muted-cell">{new Date(tx.timestamp).toLocaleString()}</td></tr>)}</tbody></table></div></Card>
  </motion.div>
}

function WalletExplorer({ refresh }: { refresh: number }) {
  const [search, setSearch] = useState('')
  const [wallets, setWallets] = useState<WalletRow[]>([])
  const [selected, setSelected] = useState<string>('')
  const [detail, setDetail] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    setBusy(true)
    api<{ wallets: WalletRow[] }>(`/wallets?limit=500&search=${encodeURIComponent(search)}`, { signal: controller.signal })
      .then(r => { setWallets(r.wallets); setSelected(current => r.wallets.some(w => w.wallet === current) ? current : r.wallets[0]?.wallet || '') })
      .catch(e => { if (e.name !== 'AbortError') setError(e.message) })
      .finally(() => { if (!controller.signal.aborted) setBusy(false) })
    return () => controller.abort()
  }, [refresh, search])
  useEffect(() => {
    if (!selected) return
    api<any>(`/wallets/${encodeURIComponent(selected)}`).then(setDetail).catch(e => setError(e.message))
  }, [selected, refresh])
  const filtered = wallets
  const row = detail?.wallet
  return <div className="page-stack"><SectionTitle eyebrow="ADDRESS INVESTIGATION" title="Wallet explorer" detail="Search addresses to examine transaction patterns, group assignment, and explainable behavioral signals." />
    <div className="explorer-grid"><Card className="wallet-list-card"><div className="searchbox"><Search size={16} /><input placeholder="Search wallet address…" value={search} onChange={e => setSearch(e.target.value)} /><span>{filtered.length} ADDRESSES</span></div><div className="wallet-list">{filtered.map(w => <button key={w.wallet} onClick={() => setSelected(w.wallet)} className={`wallet-row ${selected === w.wallet ? 'chosen' : ''}`}><span className="wallet-avatar"><Wallet size={16} /></span><span className="wallet-row-copy"><b>{short(w.wallet, 14)}</b><small>{w.total_transactions} tx · {btc(w.total_volume)}</small></span><i className="cluster-dot" style={{ background: clusterColor(w.cluster) }} />{w.is_anomaly && <AlertTriangle className="warning-icon" size={14} />}</button>)}{!filtered.length && <Empty text={busy ? 'Loading addresses…' : 'No matching wallet addresses'} />}</div></Card>
      <div className="detail-column">{error && <div className="error-banner">{error}</div>}{row && detail ? <>
        <Card className="wallet-hero"><div className="wallet-hero-top"><div className="wallet-large-icon"><Fingerprint size={24} /></div><div><div className="eyebrow">BITCOIN ADDRESS</div><h2 className="address-heading">{row.address}</h2><div className="hero-badges"><span className="cluster-badge" style={{ color: clusterColor(row.cluster), borderColor: `${clusterColor(row.cluster)}55` }}><i style={{ background: clusterColor(row.cluster) }} />{clusterName(row.cluster)}</span>{row.is_anomaly && <span className="anomaly-badge"><AlertTriangle size={12} /> UNUSUAL PATTERN</span>}</div></div></div><div className="wallet-metrics"><div><small>TRANSACTIONS</small><b>{row.total_transactions}</b></div><div><small>RECEIVED</small><b>{btc(row.btc_received)}</b></div><div><small>SENT</small><b>{btc(row.btc_sent)}</b></div><div><small>COUNTERPARTIES</small><b>{row.unique_counterparties}</b></div></div></Card>
        <Card className="explain-card"><div className="card-heading"><div className="heading-with-icon"><span className="explain-icon"><Sparkles size={16} /></span><div><h2>Explainable Wallet Intelligence</h2><p>Reasoned from observed values and active model output</p></div></div></div><p className="behavior-copy">{detail.intelligence.behavior}. Average transaction volume is <b>{btc(detail.intelligence.average_transaction_volume_btc, 5)}</b> at <b>{detail.intelligence.transaction_frequency_per_day}</b> transactions/day.</p><div className="contributor-head"><span>ANOMALY SIGNAL CONTRIBUTORS</span><span>{detail.intelligence.unusual ? 'FLAGGED BY MODEL' : 'NO UNUSUAL FLAG'}</span></div><div className="contributor-list">{detail.intelligence.anomaly_contributors.map((x: any) => <div className="contributor" key={x.feature}><span>{x.feature}</span><div><i style={{ width: `${Math.min(96, 22 + Math.log1p(Math.abs(x.value)) * 14)}%` }} /></div><small>{x.relative_level}</small></div>)}</div><div className="caveat"><ShieldAlert size={14} /> {detail.intelligence.caveat}</div></Card>
        <Card className="activity-table wallet-txs"><div className="card-heading"><div><h2>Address activity</h2><p>{detail.transactions.length} incoming and outgoing records</p></div></div><div className="table-scroll"><table><thead><tr><th>DIRECTION</th><th>COUNTERPARTY</th><th>AMOUNT</th><th>FEE</th><th>DATE</th></tr></thead><tbody>{detail.transactions.slice(0, 12).map((tx: any) => <tr key={tx.tx_id}><td><span className={`direction ${tx.direction}`}>{tx.direction === 'incoming' ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}{tx.direction}</span></td><td className="mono">{short(tx.counterparty, 10)}</td><td className="value-cell">{btc(tx.btc_amount, 6)}</td><td className="muted-cell">{Number(tx.fee_btc).toFixed(6)}</td><td className="muted-cell">{new Date(tx.timestamp).toLocaleDateString()}</td></tr>)}</tbody></table></div></Card>
      </> : <Card className="detail-placeholder"><Empty text="Select a wallet to inspect its observed behavior" /></Card>}</div></div>
  </div>
}

function NetworkPage({ refresh }: { refresh: number }) {
  const [search, setSearch] = useState('')
  const [data, setData] = useState<{ nodes: any[]; edges: any[] }>({ nodes: [], edges: [] })
  const [selected, setSelected] = useState<any>(null)
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])
  const [error, setError] = useState('')
  const [selectedDetail, setSelectedDetail] = useState<any>(null)
  const load = useCallback(() => api<typeof data>(`/network?limit=70&search=${encodeURIComponent(search)}`).then(setData).catch(e => setError(e.message)), [search])
  useEffect(() => { void load() }, [load, refresh])
  useEffect(() => {
    setNodes(data.nodes.map((n, i) => ({ id: n.id, type: 'default', position: { x: 70 + (i % 7) * 145, y: 70 + Math.floor(i / 7) * 110 }, data: { label: <div className="graph-node-label"><span style={{ background: clusterColor(n.cluster) }} />{short(n.id, 7)}</div> }, style: { background: '#121e2b', color: '#cbd8e4', border: `1px solid ${clusterColor(n.cluster)}77`, borderRadius: 13, fontSize: 10, minWidth: n.size + 45, padding: 8, boxShadow: `0 0 16px ${clusterColor(n.cluster)}12` } })))
    setEdges(data.edges.map((e, i) => ({ id: `${e.sender}-${e.receiver}-${i}`, source: e.sender, target: e.receiver, label: Number(e.weight).toFixed(2), animated: false, style: { stroke: '#344859', strokeWidth: Math.min(3, 0.8 + Math.log1p(e.count) * 0.5) }, labelStyle: { fill: '#71869a', fontSize: 8 }, labelBgStyle: { fill: '#0a121c' } })))
  }, [data, setNodes, setEdges])
  const selectedNode = data.nodes.find(n => n.id === selected)
  useEffect(() => {
    if (selected) api<any>(`/wallets/${encodeURIComponent(selected)}`).then(setSelectedDetail).catch(e => setError(e.message))
  }, [selected, refresh])
  return <div className="page-stack"><SectionTitle eyebrow="TRANSACTION TOPOLOGY" title="Network intelligence" detail="Explore observed transfer relationships. Drag nodes, zoom, and select an address to reveal its cluster." action={<div className="network-search"><Search size={15} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Filter wallet IDs" onKeyDown={e => e.key === 'Enter' && load()} /><button onClick={load}>SEARCH</button></div>} />
    <div className="network-layout"><Card className="graph-card"><div className="graph-topline"><span><i className="status-dot" /> {nodes.length} nodes · {edges.length} relationships</span><span className="graph-hint">Drag to reposition · scroll to zoom</span></div>{error ? <Empty text={error} /> : <div className="flow-area"><ReactFlow nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onNodeClick={(_, node) => setSelected(node.id)} fitView fitViewOptions={{ padding: 0.22 }} minZoom={0.15} maxZoom={2.5}><Background color="#263648" gap={24} size={1} /><MiniMap nodeColor={n => (n.style?.border as string || '#28d7c1').replace('1px solid ', '')} maskColor="rgba(5, 11, 18, .72)" /><Controls /></ReactFlow></div>}<div className="graph-legend">{Array.from(new Set(data.nodes.map(n => n.cluster).filter((cluster: number) => cluster >= 0))).sort((a: number, b: number) => a - b).map(cluster => <span key={cluster}><i style={{ background: clusterColor(cluster) }} />{clusterName(cluster)}</span>)}{data.nodes.some(n => n.cluster < 0) && <span><i style={{ background: '#8592a4' }} />Noise</span>}</div></Card>
      <Card className="node-inspector"><div className="card-heading"><div><h2>Address intelligence</h2><p>Selected network node</p></div><Network size={17} className="muted-icon" /></div>{selectedNode ? <><div className="inspector-address"><span className="wallet-large-icon"><Wallet size={20} /></span><code>{selectedNode.id}</code></div><span className="cluster-badge" style={{ color: clusterColor(selectedNode.cluster), borderColor: `${clusterColor(selectedNode.cluster)}55` }}><i style={{ background: clusterColor(selectedNode.cluster) }} />{clusterName(selectedNode.cluster)}</span>{selectedDetail?.wallet && <div className="inspector-stats"><span>Transactions <b>{selectedDetail.wallet.total_transactions}</b></span><span>Received <b>{btc(selectedDetail.wallet.btc_received)}</b></span><span>Sent <b>{btc(selectedDetail.wallet.btc_sent)}</b></span><span>Counterparties <b>{selectedDetail.wallet.unique_counterparties}</b></span></div>}<div className="inspector-note">{selectedDetail?.intelligence?.behavior || 'Loading address behavior…'}</div></> : <div className="inspector-empty"><GitFork size={26} /><span>Select a node in the graph</span></div>}</Card></div>
  </div>
}

function ClusterPage({ refresh }: { refresh: number }) {
  const [algorithm, setAlgorithm] = useState('kmeans')
  const [clusters, setClusters] = useState(4)
  const [eps, setEps] = useState(1.15)
  const [minSamples, setMinSamples] = useState(3)
  const [data, setData] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = useCallback(() => { setBusy(true); setError(''); api<any>(`/clusters?algorithm=${algorithm}&n_clusters=${clusters}&eps=${eps}&min_samples=${minSamples}`).then(setData).catch(e => setError(e.message)).finally(() => setBusy(false)) }, [algorithm, clusters, eps, minSamples])
  useEffect(() => { void run() }, [run, refresh])
  return <div className="page-stack"><SectionTitle eyebrow="UNSUPERVISED LEARNING" title="Cluster analysis" detail="Compare behavioral groupings using scaled wallet features and PCA projection." action={<button className="primary-button" disabled={busy} onClick={run}><Activity size={15} />{busy ? 'Running…' : 'Run analysis'}</button>} />
    <div className="model-control-row"><Card className="control-card"><label>CLUSTERING ALGORITHM<select value={algorithm} onChange={e => setAlgorithm(e.target.value)}><option value="kmeans">K-Means</option><option value="dbscan">DBSCAN</option><option value="agglomerative">Agglomerative</option></select></label><div className="range-control"><label>Target clusters <b>{clusters}</b></label><input type="range" min="2" max="10" value={clusters} onChange={e => setClusters(+e.target.value)} disabled={algorithm === 'dbscan'} /></div><div className="range-control"><label>DBSCAN epsilon <b>{eps.toFixed(2)}</b></label><input type="range" min=".25" max="3" step=".05" value={eps} onChange={e => setEps(+e.target.value)} disabled={algorithm !== 'dbscan'} /></div><div className="range-control"><label>Minimum samples <b>{minSamples}</b></label><input type="range" min="2" max="10" value={minSamples} onChange={e => setMinSamples(+e.target.value)} disabled={algorithm !== 'dbscan'} /></div></Card>
      <Card className="cluster-summary-card"><div className="eyebrow">MODEL OUTPUT</div><div className="model-metrics">{[['CLUSTERS', data?.metadata.clusters ?? '—'], ['NOISE POINTS', data?.metadata.noise_points ?? '—'], ['SILHOUETTE', data?.metadata.silhouette_score ?? 'N/A'], ['RUNTIME', data ? `${data.metadata.execution_ms} ms` : '—']].map(([label, value]) => <div key={label}><small>{label}</small><b>{value}</b></div>)}</div><p className="muted-note">Silhouette is omitted when cluster labels cannot support a meaningful score.</p></Card></div>
    {error && <div className="error-banner">{error}</div>}
    {data && <div className="two-col"><Card className="chart-card pca-card"><div className="card-heading"><div><h2>PCA wallet projection</h2><p>Two principal components · scaled & log-transformed features</p></div><span className="tiny-pill">{data.points.length} POINTS</span></div><ResponsiveContainer width="100%" height={325}><ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 0 }}><CartesianGrid stroke="#1b2836" /><XAxis type="number" dataKey="pca_x" name="PCA 1" tick={{ fill: '#718096', fontSize: 10 }} tickLine={false} axisLine={false} /><YAxis type="number" dataKey="pca_y" name="PCA 2" tick={{ fill: '#718096', fontSize: 10 }} tickLine={false} axisLine={false} /><Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{ background: '#101a26', border: '1px solid #263748', borderRadius: 10, color: '#eaf2f8' }} formatter={(v: number) => v.toFixed(3)} /><Scatter data={data.points} name="Wallets">{data.points.map((p: any) => <Cell key={p.wallet} fill={clusterColor(p.cluster)} />)}</Scatter></ScatterChart></ResponsiveContainer><div className="variance-note">Explained variance · PC1 {(data.metadata.explained_variance[0] * 100).toFixed(1)}% · PC2 {(data.metadata.explained_variance[1] * 100).toFixed(1)}%</div></Card>
      <Card className="cluster-table-card"><div className="card-heading"><div><h2>Cluster characteristics</h2><p>Group-level behavioral averages</p></div></div><div className="table-scroll"><table><thead><tr><th>GROUP</th><th>WALLETS</th><th>AVG TX</th><th>AVG BTC</th></tr></thead><tbody>{data.distribution.map((c: any) => <tr key={c.cluster}><td><span className="cluster-name"><i style={{ background: clusterColor(c.cluster) }} />{c.name}</span></td><td>{c.wallets}</td><td>{Number(c.avg_transactions).toFixed(1)}</td><td>{btc(c.avg_volume_btc, 3)}</td></tr>)}</tbody></table></div><div className="feature-chips"><span>FEATURES</span>{data.features.map((f: string) => <i key={f}>{f.replace(/_/g, ' ')}</i>)}</div></Card></div>}
  </div>
}

function AnomalyPage({ refresh }: { refresh: number }) {
  const [data, setData] = useState<any>(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { api<any>('/anomalies').then(setData).catch(e => setError(e.message)) }, [refresh])
  const rows = (data?.wallets || []).filter((r: any) => r.wallet.toLowerCase().includes(search.toLowerCase()))
  return <div className="page-stack"><SectionTitle eyebrow="STATISTICAL OUTLIERS" title="Anomaly detection" detail="Isolation Forest highlights wallet behavior that differs from the observed dataset. A flag is not an accusation." />
    <div className="anomaly-summary"><Card className="anomaly-callout"><div className="anomaly-emblem"><ShieldAlert size={22} /></div><div><small>METHOD</small><b>Isolation Forest</b><span>Unsupervised outlier detection · deterministic seed</span></div><span className="anomaly-threshold">{data?.threshold_method || 'Scoring activity…'}</span></Card></div>
    {error && <div className="error-banner">{error}</div>}
    <Card className="activity-table"><div className="card-heading"><div><h2>Unusual behavior signals</h2><p>{rows.length} flagged wallets ranked by anomaly score</p></div><div className="table-search"><Search size={15} /><input placeholder="Filter addresses" value={search} onChange={e => setSearch(e.target.value)} /></div></div><div className="table-scroll"><table><thead><tr><th>WALLET</th><th>SCORE</th><th>CLUSTER</th><th>TX COUNT</th><th>AVG VALUE</th><th>MODEL CONTRIBUTION</th></tr></thead><tbody>{rows.map((r: any) => { const explain = typeof r.intelligence === 'string' ? JSON.parse(r.intelligence) : r.intelligence; return <tr key={r.wallet}><td><span className="mono">{short(r.wallet, 11)}</span></td><td><span className="score-pill">{Number(r.anomaly_score).toFixed(4)}</span></td><td><span className="cluster-name"><i style={{ background: clusterColor(r.cluster) }} />{clusterName(r.cluster)}</span></td><td>{r.total_transactions}</td><td>{btc(r.avg_tx_value, 5)}</td><td><div className="feature-reasons">{explain?.anomaly_contributors?.slice(0, 2).map((x: any) => <span key={x.feature}>{x.feature}</span>)}</div></td></tr> })}</tbody></table>{!rows.length && <Empty text="No anomaly records match this search" />}</div></Card>
    <div className="caveat"><ShieldAlert size={14} /> Anomaly scores indicate statistical rarity within this dataset only. They are not proof of criminal activity, intent, or wallet ownership.</div>
  </div>
}

function LabPage({ refresh }: { refresh: number }) {
  const [data, setData] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [clusters, setClusters] = useState(4)
  const run = () => { setBusy(true); setError(''); api<any>(`/models/compare?n_clusters=${clusters}`).then(setData).catch(e => setError(e.message)).finally(() => setBusy(false)) }
  useEffect(() => { run() }, [refresh])
  return <div className="page-stack"><SectionTitle eyebrow="MODEL BENCHMARKING" title="Model laboratory" detail="Run a consistent comparison across clustering approaches on the active wallet feature matrix." action={<button className="primary-button" onClick={run} disabled={busy}><Cpu size={15} />{busy ? 'Benchmarking…' : 'Run comparison'}</button>} />
    <Card className="lab-controls"><div className="lab-control-copy"><span className="control-symbol"><Gauge size={17} /></span><div><b>Shared evaluation setup</b><small>Identical cleaned dataset and scaled features for every model.</small></div></div><label>Target clusters <input type="number" min="2" max="12" value={clusters} onChange={e => setClusters(Math.max(2, Math.min(12, +e.target.value || 2)))} /></label></Card>
    {error && <div className="error-banner">{error}</div>}
    <div className="lab-grid">{(data?.models || []).map((m: any, i: number) => <Card className="lab-model-card" key={m.algorithm}><div className="lab-model-top"><span className={`algorithm-icon algo-${i}`}><Cpu size={18} /></span><span className="tiny-pill">CLUSTERING</span></div><h2>{m.algorithm === 'kmeans' ? 'K-Means' : m.algorithm === 'dbscan' ? 'DBSCAN' : 'Agglomerative'}</h2><p>{m.algorithm === 'kmeans' ? 'Centroid-based partitioning' : m.algorithm === 'dbscan' ? 'Density-based with noise labeling' : 'Hierarchical bottom-up grouping'}</p><div className="lab-metrics"><div><small>CLUSTERS</small><b>{m.clusters}</b></div><div><small>NOISE</small><b>{m.noise_points}</b></div><div><small>SILHOUETTE</small><b>{m.silhouette_score ?? 'N/A'}</b></div><div><small>EXECUTION</small><b>{m.execution_ms} ms</b></div></div><div className="metric-bar"><i style={{ width: `${Math.max(3, Math.min(100, (m.silhouette_score || 0) * 100))}%`, background: COLORS[i] }} /></div></Card>)}</div>
    <Card className="anomaly-model-row"><div className="algorithm-icon algo-2"><ShieldAlert size={18} /></div><div><h2>Isolation Forest</h2><p>Independent outlier model · ranked threshold from observed scores</p></div><span className="tiny-pill">ANOMALY DETECTION</span></Card>
    <div className="caveat">Execution timings are measured on this runtime and dataset; do not compare them across different environments as absolute performance benchmarks.</div>
  </div>
}

function DatasetPage({ onChange }: { onChange: () => void }) {
  const [data, setData] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const load = () => api<any>('/dataset/preview').then(setData).catch(e => setError(e.message))
  useEffect(() => { void load() }, [])
  const upload = async (file?: File) => {
    if (!file) return
    setBusy(true); setMessage(''); setError('')
    try {
      const body = new FormData(); body.append('file', file)
      const result = await api<any>('/dataset/upload', { method: 'POST', body })
      setMessage(`Loaded ${result.rows.toLocaleString()} valid transactions · ${result.wallets} wallets`)
      onChange(); await load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Upload failed') } finally { setBusy(false) }
  }
  const reset = async () => {
    setBusy(true); setError('')
    try { await api('/dataset/reset', { method: 'POST' }); setMessage('Synthetic demonstration dataset restored.'); onChange(); await load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not restore sample dataset') } finally { setBusy(false) }
  }
  return <div className="page-stack"><SectionTitle eyebrow="DATA WORKSPACE" title="Dataset manager" detail="Inspect, preprocess, and replace the active transaction dataset. Analytics recompute from the loaded records." />
    <div className="dataset-summary-grid"><Card className="dataset-stat"><Database size={18} /><small>ACTIVE DATASET</small><b>{data?.dataset_name || 'Loading…'}</b><span>{data?.synthetic ? 'Synthetic demo' : 'Uploaded CSV'}</span></Card><Card className="dataset-stat"><ArrowLeftRight size={18} /><small>VALID TRANSACTIONS</small><b>{data?.total_rows?.toLocaleString() ?? '—'}</b><span>After validation & deduplication</span></Card><Card className="dataset-stat"><Wallet size={18} /><small>UNIQUE WALLETS</small><b>{data?.wallets?.toLocaleString() ?? '—'}</b><span>Sender and receiver addresses</span></Card><Card className="dataset-stat"><AlertTriangle size={18} /><small>MISSING VALUES</small><b>{data?.missing_values ?? '—'}</b><span>Remaining in normalized data</span></Card></div>
    <Card className="upload-panel"><div className="upload-art"><Upload size={23} /></div><div className="upload-copy"><h2>Bring your transaction data</h2><p>CSV format · max 20 MB · duplicate transaction IDs are removed. Required: tx_id, timestamp, sender, receiver, btc_amount, fee_btc.</p><div className="upload-actions"><label className="primary-button file-button"><Upload size={15} />{busy ? 'Processing…' : 'Upload CSV'}<input type="file" accept=".csv,text/csv" disabled={busy} onChange={e => { void upload(e.target.files?.[0]); e.currentTarget.value = '' }} /></label><button className="secondary-button" disabled={busy} onClick={reset}>Restore sample dataset</button><a className="text-link" href="/sample_transactions.csv" download><Download size={14} /> Download sample CSV</a></div>{message && <div className="success-message">{message}</div>}{error && <div className="inline-error">{error}</div>}</div></Card>
    <Card className="activity-table"><div className="card-heading"><div><h2>Preprocessed data preview</h2><p>First 20 normalized rows · {data?.columns?.join(' · ')}</p></div><span className="tiny-pill">{data?.total_rows ?? 0} ROWS</span></div><div className="table-scroll"><table><thead><tr>{(data?.columns || []).map((col: string) => <th key={col}>{col.replace(/_/g, ' ').toUpperCase()}</th>)}</tr></thead><tbody>{(data?.rows || []).map((row: any, i: number) => <tr key={`${row.tx_id}-${i}`}>{(data?.columns || []).map((col: string) => <td className={['sender', 'receiver', 'tx_id'].includes(col) ? 'mono' : ''} key={col}>{col === 'btc_amount' || col === 'fee_btc' ? Number(row[col]).toFixed(6) : String(row[col]).replace('T', ' ').slice(0, 19)}</td>)}</tr>)}</tbody></table></div></Card>
    <div className="caveat"><Database size={14} /> Incoming files are processed in memory for this session and are not written to disk. Supported preprocessing removes invalid rows and deduplicates tx_id.</div>
  </div>
}

function ReportsPage({ overview }: { overview: Overview | null }) {
  const [message, setMessage] = useState('')
  const download = (format: string) => {
    setMessage('')
    fetch(`${API}/reports/export?format=${format}`).then(async response => {
      if (!response.ok) throw new Error((await response.json()).detail || 'Report export failed')
      const blob = await response.blob()
      const href = URL.createObjectURL(blob)
      const link = document.createElement('a'); link.href = href; link.download = `cointrace-report.${format}`; link.click()
      URL.revokeObjectURL(href); setMessage(`${format.toUpperCase()} report generated from ${overview?.dataset_name || 'active dataset'}.`)
    }).catch(e => setMessage(e.message))
  }
  const cards = [
    { format: 'pdf', title: 'Investigation brief', detail: 'Portable, shareable summary with dataset context, model output, and a responsible-use note.', icon: FileBarChart2, label: 'PDF DOCUMENT' },
    { format: 'csv', title: 'Wallet intelligence table', detail: 'Wallet-level feature matrix with cluster assignments, PCA coordinates, and anomaly scores.', icon: Database, label: 'CSV DATA' },
    { format: 'json', title: 'Full analysis payload', detail: 'Machine-readable report with summary, active clustering metadata, and wallet-level results.', icon: Blocks, label: 'JSON EXPORT' },
  ]
  return <div className="page-stack"><SectionTitle eyebrow="CASE DOCUMENTATION" title="Investigation reports" detail="Generate downloadable results directly from your active dataset and current analysis outputs." />
    <div className="report-context"><div className="report-context-icon"><Activity size={18} /></div><div><small>ACTIVE ANALYSIS CONTEXT</small><b>{overview?.dataset_name || 'Dataset loading'}</b><span>{overview?.transactions_processed.toLocaleString() ?? '—'} transactions · {overview?.wallets_analyzed.toLocaleString() ?? '—'} wallets · {overview?.clusters_discovered ?? '—'} observed clusters</span></div><span className={`context-badge ${overview?.synthetic ? 'demo' : ''}`}>{overview?.synthetic ? 'DEMO DATA' : 'LIVE DATASET'}</span></div>
    <div className="reports-grid">{cards.map(({ format, title, detail, icon: Icon, label }) => <Card className="report-card" key={format}><div className="report-card-top"><span className="report-icon"><Icon size={20} /></span><span className="tiny-pill">{label}</span></div><h2>{title}</h2><p>{detail}</p><button className="secondary-button" onClick={() => download(format)}><Download size={15} /> Generate {format.toUpperCase()} <ExternalLink size={13} /></button></Card>)}</div>
    {message && <div className={message.includes('generated') ? 'success-message' : 'inline-error'}>{message}</div>}
    <Card className="report-note"><ShieldAlert size={17} /><div><b>Methodology and responsible interpretation</b><p>Reports describe unsupervised statistical patterns in the supplied dataset. Wallet clustering does not establish identity or common ownership. Anomaly flags are not evidence of criminal behavior.</p></div></Card>
  </div>
}
