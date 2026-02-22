'use client'

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { uploadAndTrainDocument, getDocuments, deleteDocuments, crawlWebsite, useRAGKnowledgeBase } from '@/lib/ragKnowledgeBase'
import parseLLMJson from '@/lib/jsonParser'
import { cn, generateUUID } from '@/lib/utils'
import {
  RiHeadphoneLine,
  RiSendPlaneFill,
  RiAddLine,
  RiHistoryLine,
  RiChatSmile2Line,
  RiTicketLine,
  RiUpload2Line,
  RiDeleteBin6Line,
  RiSearchLine,
  RiFilterLine,
  RiCloseLine,
  RiFileTextLine,
  RiGlobalLine,
  RiArrowRightSLine,
  RiArrowDownSLine,
  RiCheckboxCircleLine,
  RiAlertLine,
  RiTimeLine,
  RiMenuLine,
  RiInformationLine,
  RiLoader4Line,
  RiRobot2Line,
  RiUser3Line,
  RiErrorWarningLine,
  RiRefreshLine,
  RiArrowLeftSLine,
  RiBookOpenLine,
  RiDatabase2Line
} from 'react-icons/ri'

// === CONSTANTS ===
const MANAGER_AGENT_ID = '699abbd87984fa1c3c499210'
const KB_AGENT_ID = '699abba840a6251d913b49e8'
const TICKET_AGENT_ID = '699abbc3011793ee2a7c1b95'
const RAG_ID = '699abb94e12ce1682031350e'

// === INTERFACES ===
interface Message {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: Date
  sources?: string[]
  ticketInfo?: {
    ticket_id: string
    subject: string
    priority: string
    category: string
    status: string
  }
  responseType?: 'answer' | 'escalation' | 'clarification'
  needsFollowup?: boolean
}

interface Conversation {
  id: string
  title: string
  messages: Message[]
  status: 'pending' | 'resolved' | 'escalated'
  createdAt: Date
  updatedAt: Date
  sessionId: string
}

// === SAMPLE DATA ===
function getSampleConversations(): Conversation[] {
  const now = new Date()
  const twoMinAgo = new Date(now.getTime() - 2 * 60000)
  const oneHourAgo = new Date(now.getTime() - 60 * 60000)
  const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60000)
  const twoDaysAgo = new Date(now.getTime() - 48 * 60 * 60000)

  return [
    {
      id: 'sample-1',
      title: 'Password Reset Issue',
      messages: [
        { id: 's1m1', role: 'user', content: 'I cannot reset my password. The reset link keeps expiring before I can use it.', timestamp: twoMinAgo },
        { id: 's1m2', role: 'agent', content: 'I understand the frustration with expired password reset links. Here are a few things to try:\n\n**1. Check your email filters** - The reset email may be in your spam or junk folder.\n\n**2. Request a new link** - Go to the login page and click "Forgot Password" again. The new link will be valid for 30 minutes.\n\n**3. Browser cache** - Clear your browser cache and cookies before clicking the link.\n\nIf the issue persists after trying these steps, I can escalate this to our technical team.', timestamp: twoMinAgo, responseType: 'answer', sources: ['Password Reset Guide v2.1', 'Account Recovery FAQ'] },
      ],
      status: 'resolved',
      createdAt: twoMinAgo,
      updatedAt: twoMinAgo,
      sessionId: 'sample-session-1'
    },
    {
      id: 'sample-2',
      title: 'Billing Discrepancy',
      messages: [
        { id: 's2m1', role: 'user', content: 'I was charged twice for my subscription this month. Order #ORD-2024-8847.', timestamp: oneHourAgo },
        { id: 's2m2', role: 'agent', content: 'I see you have been charged twice for your subscription. I have created a support ticket for our billing team to investigate and process a refund for the duplicate charge.', timestamp: oneHourAgo, responseType: 'escalation', ticketInfo: { ticket_id: 'TKT-20240215-001', subject: 'Duplicate billing charge - Order #ORD-2024-8847', priority: 'HIGH', category: 'Billing', status: 'Open' } },
      ],
      status: 'escalated',
      createdAt: oneHourAgo,
      updatedAt: oneHourAgo,
      sessionId: 'sample-session-2'
    },
    {
      id: 'sample-3',
      title: 'API Rate Limits',
      messages: [
        { id: 's3m1', role: 'user', content: 'What are the API rate limits for the Enterprise plan?', timestamp: yesterdayDate },
        { id: 's3m2', role: 'agent', content: 'The Enterprise plan includes the following API rate limits:\n\n- **Requests per minute:** 1,000 RPM\n- **Requests per day:** 100,000 RPD\n- **Burst limit:** 50 concurrent requests\n- **Payload size:** Up to 10MB per request\n\nYou can monitor your usage in the Developer Dashboard under **Settings > API Usage**. If you need higher limits, contact your account manager for custom enterprise options.', timestamp: yesterdayDate, responseType: 'answer', sources: ['Enterprise Plan Documentation', 'API Reference Guide'] },
      ],
      status: 'resolved',
      createdAt: yesterdayDate,
      updatedAt: yesterdayDate,
      sessionId: 'sample-session-3'
    },
    {
      id: 'sample-4',
      title: 'Integration Setup Help',
      messages: [
        { id: 's4m1', role: 'user', content: 'How do I set up the Slack integration with my account?', timestamp: twoDaysAgo },
        { id: 's4m2', role: 'agent', content: 'Could you let me know which plan you are on? The Slack integration setup process differs between the Professional and Enterprise plans. Also, do you have admin access to your Slack workspace?', timestamp: twoDaysAgo, responseType: 'clarification', needsFollowup: true },
      ],
      status: 'pending',
      createdAt: twoDaysAgo,
      updatedAt: twoDaysAgo,
      sessionId: 'sample-session-4'
    },
    {
      id: 'sample-5',
      title: 'Data Export Request',
      messages: [
        { id: 's5m1', role: 'user', content: 'I need to export all my data from the platform for compliance audit. How can I do that?', timestamp: twoDaysAgo },
        { id: 's5m2', role: 'agent', content: 'You can export your data through the platform settings:\n\n1. Navigate to **Settings > Data Management**\n2. Click **Export Data**\n3. Select the data types you want to export\n4. Choose the format (CSV, JSON, or XML)\n5. Click **Generate Export**\n\nThe export will be ready within 24 hours and you will receive an email with a download link. For compliance audits, we recommend selecting "Full Export" to include all data categories.', timestamp: twoDaysAgo, responseType: 'answer', sources: ['Data Export Guide', 'Compliance Documentation'] },
      ],
      status: 'resolved',
      createdAt: twoDaysAgo,
      updatedAt: twoDaysAgo,
      sessionId: 'sample-session-5'
    }
  ]
}

// === HELPERS ===
function relativeTime(date: Date): string {
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffSec = Math.floor(diffMs / 1000)
  const diffMin = Math.floor(diffSec / 60)
  const diffHr = Math.floor(diffMin / 60)
  const diffDay = Math.floor(diffHr / 24)

  if (diffSec < 60) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  if (diffHr < 24) return `${diffHr}h ago`
  if (diffDay === 1) return 'Yesterday'
  if (diffDay < 7) return `${diffDay}d ago`
  return date.toLocaleDateString()
}

function formatTimestamp(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text
  return text.substring(0, maxLen) + '...'
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function getPriorityColor(priority: string): string {
  const p = (priority || '').toUpperCase()
  if (p === 'URGENT') return 'bg-red-100 text-red-700 border-red-200'
  if (p === 'HIGH') return 'bg-orange-100 text-orange-700 border-orange-200'
  if (p === 'MEDIUM') return 'bg-yellow-100 text-yellow-700 border-yellow-200'
  return 'bg-green-100 text-green-700 border-green-200'
}

function getStatusColor(status: string): { bg: string; text: string; icon: React.ReactNode } {
  if (status === 'resolved') return { bg: 'bg-emerald-100', text: 'text-emerald-700', icon: <RiCheckboxCircleLine className="w-3 h-3" /> }
  if (status === 'escalated') return { bg: 'bg-amber-100', text: 'text-amber-700', icon: <RiAlertLine className="w-3 h-3" /> }
  return { bg: 'bg-blue-100', text: 'text-blue-700', icon: <RiTimeLine className="w-3 h-3" /> }
}

// === ERROR BOUNDARY ===
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// === TYPING INDICATOR ===
function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 mb-4">
      <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
        <RiRobot2Line className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="backdrop-blur-[16px] bg-white/75 border border-white/[0.18] rounded-[0.875rem] rounded-tl-sm px-4 py-3 shadow-sm">
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" />
          <div className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '0.15s' }} />
          <div className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '0.3s' }} />
        </div>
      </div>
    </div>
  )
}

// === TICKET CARD ===
function TicketCard({ ticketInfo }: { ticketInfo: { ticket_id: string; subject: string; priority: string; category: string; status: string } }) {
  return (
    <div className="mt-3 border-l-4 border-amber-400 bg-amber-50/80 backdrop-blur-[16px] rounded-r-[0.875rem] p-4 shadow-sm">
      <div className="flex items-center gap-2 mb-2">
        <RiTicketLine className="w-4 h-4 text-amber-600" />
        <span className="text-sm font-semibold text-amber-800">Support Ticket Created</span>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <span className="text-muted-foreground">Ticket ID</span>
          <p className="font-mono font-medium text-foreground">{ticketInfo?.ticket_id ?? 'N/A'}</p>
        </div>
        <div>
          <span className="text-muted-foreground">Priority</span>
          <p><span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border', getPriorityColor(ticketInfo?.priority ?? ''))}>{ticketInfo?.priority ?? 'N/A'}</span></p>
        </div>
        <div className="col-span-2">
          <span className="text-muted-foreground">Subject</span>
          <p className="font-medium text-foreground">{ticketInfo?.subject ?? 'N/A'}</p>
        </div>
        <div>
          <span className="text-muted-foreground">Category</span>
          <p className="text-foreground">{ticketInfo?.category ?? 'N/A'}</p>
        </div>
        <div>
          <span className="text-muted-foreground">Status</span>
          <p className="text-foreground">{ticketInfo?.status ?? 'N/A'}</p>
        </div>
      </div>
    </div>
  )
}

// === KNOWLEDGE BASE PANEL ===
function KnowledgeBasePanel({ isExpanded, onToggle }: { isExpanded: boolean; onToggle: () => void }) {
  const { documents, loading, error, fetchDocuments, uploadDocument, removeDocuments, crawlSite } = useRAGKnowledgeBase()
  const [crawlUrl, setCrawlUrl] = useState('')
  const [crawlLoading, setCrawlLoading] = useState(false)
  const [uploadLoading, setUploadLoading] = useState(false)
  const [kbMessage, setKbMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isExpanded) {
      fetchDocuments(RAG_ID)
    }
  }, [isExpanded])

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadLoading(true)
    setKbMessage(null)
    const result = await uploadDocument(RAG_ID, file)
    if (result.success) {
      setKbMessage({ type: 'success', text: `"${file.name}" uploaded successfully` })
    } else {
      setKbMessage({ type: 'error', text: result.error || 'Upload failed' })
    }
    setUploadLoading(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleDelete = async (fileName: string) => {
    setKbMessage(null)
    const result = await removeDocuments(RAG_ID, [fileName])
    if (result.success) {
      setKbMessage({ type: 'success', text: `"${fileName}" removed` })
    } else {
      setKbMessage({ type: 'error', text: result.error || 'Delete failed' })
    }
  }

  const handleCrawl = async () => {
    if (!crawlUrl.trim()) return
    setCrawlLoading(true)
    setKbMessage(null)
    const result = await crawlSite(RAG_ID, crawlUrl.trim())
    if (result.success) {
      setKbMessage({ type: 'success', text: 'Website crawled successfully' })
      setCrawlUrl('')
      fetchDocuments(RAG_ID)
    } else {
      setKbMessage({ type: 'error', text: result.error || 'Crawl failed' })
    }
    setCrawlLoading(false)
  }

  const docList = Array.isArray(documents) ? documents : []

  return (
    <div className="border-t border-border">
      <button onClick={onToggle} className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-foreground hover:bg-accent/50 transition-colors">
        <div className="flex items-center gap-2">
          <RiDatabase2Line className="w-4 h-4 text-muted-foreground" />
          <span>Knowledge Base</span>
        </div>
        {isExpanded ? <RiArrowDownSLine className="w-4 h-4 text-muted-foreground" /> : <RiArrowRightSLine className="w-4 h-4 text-muted-foreground" />}
      </button>

      {isExpanded && (
        <div className="px-4 pb-4 space-y-3">
          {kbMessage && (
            <div className={cn('text-xs px-3 py-2 rounded-lg', kbMessage.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700')}>
              {kbMessage.text}
            </div>
          )}

          <div>
            <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt" onChange={handleUpload} className="hidden" id="kb-upload" />
            <button onClick={() => fileInputRef.current?.click()} disabled={uploadLoading || loading} className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-secondary text-secondary-foreground rounded-xl hover:bg-accent transition-colors disabled:opacity-50">
              {uploadLoading ? <RiLoader4Line className="w-3.5 h-3.5 animate-spin" /> : <RiUpload2Line className="w-3.5 h-3.5" />}
              {uploadLoading ? 'Uploading...' : 'Upload Document'}
            </button>
          </div>

          <div className="flex gap-1.5">
            <input type="text" value={crawlUrl} onChange={(e) => setCrawlUrl(e.target.value)} placeholder="https://..." className="flex-1 text-xs px-3 py-2 rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-ring" />
            <button onClick={handleCrawl} disabled={!crawlUrl.trim() || crawlLoading} className="px-2.5 py-2 text-xs bg-secondary text-secondary-foreground rounded-lg hover:bg-accent transition-colors disabled:opacity-50">
              {crawlLoading ? <RiLoader4Line className="w-3.5 h-3.5 animate-spin" /> : <RiGlobalLine className="w-3.5 h-3.5" />}
            </button>
          </div>

          {loading && !uploadLoading && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
              <RiLoader4Line className="w-3 h-3 animate-spin" />
              Loading documents...
            </div>
          )}

          {docList.length > 0 && (
            <div className="space-y-1.5 max-h-32 overflow-y-auto">
              {docList.map((doc, idx) => (
                <div key={doc?.id ?? idx} className="flex items-center justify-between px-2.5 py-1.5 text-xs bg-background rounded-lg border border-border/50 group">
                  <div className="flex items-center gap-2 min-w-0">
                    <RiFileTextLine className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                    <span className="truncate text-foreground">{doc?.fileName ?? 'Unknown'}</span>
                  </div>
                  <button onClick={() => handleDelete(doc?.fileName ?? '')} className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-destructive transition-all">
                    <RiDeleteBin6Line className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {!loading && docList.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-2">No documents uploaded yet</p>
          )}
        </div>
      )}
    </div>
  )
}

// === CONVERSATION DETAIL PANEL (HISTORY) ===
function ConversationDetailPanel({ conversation, onClose }: { conversation: Conversation | null; onClose: () => void }) {
  if (!conversation) return null
  const statusInfo = getStatusColor(conversation.status)

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-background shadow-2xl overflow-y-auto">
        <div className="sticky top-0 bg-background/90 backdrop-blur-[16px] border-b border-border px-6 py-4 flex items-center justify-between z-10">
          <div>
            <h3 className="font-semibold text-foreground">{conversation.title}</h3>
            <div className="flex items-center gap-2 mt-1">
              <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium', statusInfo.bg, statusInfo.text)}>
                {statusInfo.icon}
                {conversation.status.charAt(0).toUpperCase() + conversation.status.slice(1)}
              </span>
              <span className="text-xs text-muted-foreground">{conversation.createdAt.toLocaleDateString()}</span>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-accent transition-colors">
            <RiCloseLine className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          {Array.isArray(conversation.messages) && conversation.messages.map((msg) => (
            <div key={msg.id} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div className={cn('max-w-[85%] rounded-[0.875rem] px-4 py-3', msg.role === 'user' ? 'bg-primary text-primary-foreground rounded-br-sm' : 'bg-card border border-border rounded-bl-sm')}>
                <div className="text-sm leading-relaxed">{msg.role === 'user' ? msg.content : renderMarkdown(msg.content)}</div>
                {Array.isArray(msg?.sources) && msg.sources.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-border/30">
                    {msg.sources.map((s, i) => (
                      <span key={i} className="inline-flex items-center gap-1 text-xs px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full">
                        <RiBookOpenLine className="w-3 h-3" />{s}
                      </span>
                    ))}
                  </div>
                )}
                {msg.ticketInfo && <TicketCard ticketInfo={msg.ticketInfo} />}
                <p className="text-[10px] mt-2 opacity-60">{formatTimestamp(msg.timestamp)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// === MAIN PAGE ===
export default function Page() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [currentView, setCurrentView] = useState<'chat' | 'history'>('chat')
  const [inputValue, setInputValue] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sampleDataOn, setSampleDataOn] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [kbExpanded, setKbExpanded] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  const [historySearch, setHistorySearch] = useState('')
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'all' | 'resolved' | 'escalated' | 'pending'>('all')
  const [historyDateFilter, setHistoryDateFilter] = useState<'all' | 'today' | 'week' | 'month'>('all')
  const [detailConversation, setDetailConversation] = useState<Conversation | null>(null)

  const chatEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const pendingSendRef = useRef<string | null>(null)

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [conversations, isTyping, activeConversationId])

  const activeConversation = useMemo(() => {
    return conversations.find(c => c.id === activeConversationId) ?? null
  }, [conversations, activeConversationId])

  const displayConversations = useMemo(() => {
    if (sampleDataOn) {
      const sampleConvos = getSampleConversations()
      const realIds = new Set(conversations.map(c => c.id))
      const nonDupSamples = sampleConvos.filter(s => !realIds.has(s.id))
      return [...conversations, ...nonDupSamples].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    }
    return [...conversations].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
  }, [conversations, sampleDataOn])

  const filteredHistory = useMemo(() => {
    let filtered = displayConversations

    if (historyStatusFilter !== 'all') {
      filtered = filtered.filter(c => c.status === historyStatusFilter)
    }

    if (historySearch.trim()) {
      const q = historySearch.toLowerCase()
      filtered = filtered.filter(c =>
        c.title.toLowerCase().includes(q) ||
        (Array.isArray(c.messages) && c.messages.some(m => m.content.toLowerCase().includes(q)))
      )
    }

    if (historyDateFilter !== 'all') {
      const now = new Date()
      filtered = filtered.filter(c => {
        const diff = now.getTime() - c.createdAt.getTime()
        if (historyDateFilter === 'today') return diff < 24 * 60 * 60 * 1000
        if (historyDateFilter === 'week') return diff < 7 * 24 * 60 * 60 * 1000
        if (historyDateFilter === 'month') return diff < 30 * 24 * 60 * 60 * 1000
        return true
      })
    }

    return filtered
  }, [displayConversations, historyStatusFilter, historySearch, historyDateFilter])

  const createNewConversation = useCallback(() => {
    const newConvo: Conversation = {
      id: generateUUID(),
      title: 'New Conversation',
      messages: [],
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
      sessionId: generateUUID()
    }
    setConversations(prev => [newConvo, ...prev])
    setActiveConversationId(newConvo.id)
    setCurrentView('chat')
    setInputValue('')
    setErrorMessage(null)
    setMobileSidebarOpen(false)
  }, [])

  const sendMessageToAgent = useCallback(async (message: string, convoId: string, sessionId: string) => {
    setIsTyping(true)
    setActiveAgentId(MANAGER_AGENT_ID)
    setErrorMessage(null)

    try {
      const result = await callAIAgent(message, MANAGER_AGENT_ID, { session_id: sessionId })

      if (result.success) {
        let parsed = result?.response?.result
        if (typeof parsed === 'string') {
          parsed = parseLLMJson(parsed)
        }
        if (!parsed || (typeof parsed === 'object' && !parsed.answer && !parsed.response_type)) {
          if (result.raw_response) {
            parsed = parseLLMJson(result.raw_response)
          }
        }

        const responseType = parsed?.response_type || 'answer'
        const answer = parsed?.answer || parsed?.message || parsed?.text || result?.response?.message || 'I received your message but could not format a response.'
        const sources = Array.isArray(parsed?.sources) ? parsed.sources : []
        const ticketInfo = parsed?.ticket_info || null
        const needsFollowup = parsed?.needs_followup || false

        const agentMsg: Message = {
          id: generateUUID(),
          role: 'agent',
          content: answer,
          timestamp: new Date(),
          responseType: responseType,
          sources: sources.length > 0 ? sources : undefined,
          ticketInfo: ticketInfo ? {
            ticket_id: ticketInfo.ticket_id ?? '',
            subject: ticketInfo.subject ?? '',
            priority: ticketInfo.priority ?? '',
            category: ticketInfo.category ?? '',
            status: ticketInfo.status ?? ''
          } : undefined,
          needsFollowup: needsFollowup
        }

        let newStatus: 'pending' | 'resolved' | 'escalated' = 'pending'
        if (responseType === 'escalation' && ticketInfo) {
          newStatus = 'escalated'
        } else if (responseType === 'answer') {
          newStatus = 'resolved'
        }

        setConversations(prev => prev.map(c => {
          if (c.id === convoId) {
            return { ...c, messages: [...c.messages, agentMsg], status: newStatus, updatedAt: new Date() }
          }
          return c
        }))
      } else {
        setErrorMessage(result.error || 'Failed to get a response. Please try again.')
      }
    } catch (err) {
      setErrorMessage('Network error. Please check your connection and try again.')
    } finally {
      setIsTyping(false)
      setActiveAgentId(null)
    }
  }, [])

  const handleSend = useCallback(async () => {
    const message = inputValue.trim()
    if (!message || isTyping) return

    setErrorMessage(null)
    let convoId = activeConversationId
    let sessionId = ''

    if (!convoId) {
      const newConvo: Conversation = {
        id: generateUUID(),
        title: truncateText(message, 40),
        messages: [],
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
        sessionId: generateUUID()
      }
      setConversations(prev => [newConvo, ...prev])
      convoId = newConvo.id
      sessionId = newConvo.sessionId
      setActiveConversationId(convoId)
    } else {
      const targetConvo = conversations.find(c => c.id === convoId)
      sessionId = targetConvo?.sessionId ?? convoId ?? ''
    }

    const userMsg: Message = {
      id: generateUUID(),
      role: 'user',
      content: message,
      timestamp: new Date()
    }

    const finalConvoId = convoId

    setConversations(prev => prev.map(c => {
      if (c.id === finalConvoId) {
        const isFirstMessage = c.messages.length === 0
        return {
          ...c,
          messages: [...c.messages, userMsg],
          title: isFirstMessage ? truncateText(message, 40) : c.title,
          updatedAt: new Date()
        }
      }
      return c
    }))

    setInputValue('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }

    await sendMessageToAgent(message, finalConvoId, sessionId)
  }, [inputValue, isTyping, activeConversationId, conversations, sendMessageToAgent])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value
    if (val.length <= 500) {
      setInputValue(val)
    }
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + 'px'
    }
  }

  const selectConversation = (convoId: string) => {
    setActiveConversationId(convoId)
    setCurrentView('chat')
    setErrorMessage(null)
    setMobileSidebarOpen(false)
  }

  const agents = [
    { id: MANAGER_AGENT_ID, name: 'Support Coordinator', purpose: 'Routes queries and orchestrates responses' },
    { id: KB_AGENT_ID, name: 'Knowledge Base Agent', purpose: 'Searches KB for answers' },
    { id: TICKET_AGENT_ID, name: 'Ticket Creation Agent', purpose: 'Creates HubSpot support tickets' },
  ]

  return (
    <ErrorBoundary>
      <div className="min-h-screen h-screen bg-gradient-to-br from-[hsl(210,20%,97%)] via-[hsl(220,25%,95%)] to-[hsl(230,15%,97%)] text-foreground flex overflow-hidden">

        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={() => setMobileSidebarOpen(false)} />
          </div>
        )}

        {/* LEFT SIDEBAR */}
        <aside className={cn(
          'flex flex-col border-r border-border bg-[hsl(210,40%,97%)] transition-all duration-300 z-50',
          'fixed lg:relative inset-y-0 left-0',
          mobileSidebarOpen ? 'translate-x-0 w-[300px]' : '-translate-x-full lg:translate-x-0',
          sidebarOpen ? 'lg:w-[300px] lg:min-w-[280px]' : 'lg:w-0 lg:min-w-0 lg:overflow-hidden'
        )}>
          {/* Sidebar Header */}
          <div className="px-5 py-5 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-[0.875rem] bg-primary flex items-center justify-center">
                <RiHeadphoneLine className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="font-serif font-bold text-lg tracking-tight text-foreground leading-none">Support Hub</h1>
                <p className="text-xs text-muted-foreground mt-0.5">AI Customer Support</p>
              </div>
            </div>
          </div>

          {/* New Chat Button */}
          <div className="px-4 pt-4 pb-2">
            <button onClick={createNewConversation} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium text-sm hover:opacity-90 transition-opacity shadow-md">
              <RiAddLine className="w-4 h-4" />
              New Chat
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="px-4 pt-2 pb-1">
            <div className="flex bg-secondary rounded-xl p-1">
              <button onClick={() => { setCurrentView('chat'); setMobileSidebarOpen(false) }} className={cn('flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-all', currentView === 'chat' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground')}>
                <RiChatSmile2Line className="w-3.5 h-3.5" />
                Chat
              </button>
              <button onClick={() => { setCurrentView('history'); setMobileSidebarOpen(false) }} className={cn('flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-all', currentView === 'history' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground')}>
                <RiHistoryLine className="w-3.5 h-3.5" />
                History
              </button>
            </div>
          </div>

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto px-3 py-2">
            {displayConversations.length === 0 ? (
              <div className="text-center py-8 px-4">
                <RiChatSmile2Line className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-xs text-muted-foreground">No conversations yet</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Start a new chat above</p>
              </div>
            ) : (
              <div className="space-y-1">
                {displayConversations.map(convo => {
                  const statusInfo = getStatusColor(convo.status)
                  const firstUserMsg = Array.isArray(convo.messages) ? convo.messages.find(m => m.role === 'user') : undefined
                  const preview = firstUserMsg ? truncateText(firstUserMsg.content, 50) : 'No messages yet'
                  const isActive = convo.id === activeConversationId

                  return (
                    <button key={convo.id} onClick={() => selectConversation(convo.id)} className={cn('w-full text-left px-3 py-2.5 rounded-xl transition-all group', isActive ? 'bg-accent/80 shadow-sm' : 'hover:bg-accent/40')}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-foreground truncate flex-1">{convo.title}</p>
                        <span className="text-[10px] text-muted-foreground whitespace-nowrap mt-0.5">{relativeTime(convo.updatedAt)}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{preview}</p>
                      <div className="mt-1.5">
                        <span className={cn('inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium', statusInfo.bg, statusInfo.text)}>
                          {statusInfo.icon}
                          {convo.status.charAt(0).toUpperCase() + convo.status.slice(1)}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Knowledge Base Section */}
          <KnowledgeBasePanel isExpanded={kbExpanded} onToggle={() => setKbExpanded(prev => !prev)} />

          {/* Agent Status Section */}
          <div className="border-t border-border px-4 py-3">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Agents</p>
            <div className="space-y-1.5">
              {agents.map(agent => (
                <div key={agent.id} className="flex items-center gap-2">
                  <div className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', activeAgentId === agent.id ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30')} />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-foreground truncate">{agent.name}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{agent.purpose}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sample Data Toggle */}
          <div className="border-t border-border px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Sample Data</span>
              <button onClick={() => setSampleDataOn(prev => !prev)} className={cn('relative w-9 h-5 rounded-full transition-colors', sampleDataOn ? 'bg-primary' : 'bg-muted')}>
                <span className={cn('absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform', sampleDataOn ? 'left-[18px]' : 'left-0.5')} />
              </button>
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <header className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-border bg-background/80 backdrop-blur-[16px]">
            <div className="flex items-center gap-3">
              <button onClick={() => setMobileSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-accent transition-colors">
                <RiMenuLine className="w-5 h-5" />
              </button>
              <button onClick={() => setSidebarOpen(prev => !prev)} className="hidden lg:flex p-2 rounded-lg hover:bg-accent transition-colors">
                {sidebarOpen ? <RiArrowLeftSLine className="w-5 h-5" /> : <RiArrowRightSLine className="w-5 h-5" />}
              </button>
              <div>
                <h2 className="font-serif font-semibold text-lg tracking-tight text-foreground">
                  {currentView === 'history' ? 'Conversation History' : (activeConversation?.title || 'New Conversation')}
                </h2>
                {currentView === 'chat' && activeConversation && (
                  <div className="flex items-center gap-2 mt-0.5">
                    {(() => {
                      const si = getStatusColor(activeConversation.status)
                      return (
                        <span className={cn('inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium', si.bg, si.text)}>
                          {si.icon}
                          {activeConversation.status.charAt(0).toUpperCase() + activeConversation.status.slice(1)}
                        </span>
                      )
                    })()}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {activeAgentId && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-medium">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Processing
                </div>
              )}
            </div>
          </header>

          {/* Content Area */}
          {currentView === 'chat' ? (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Chat Messages */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
                {!activeConversation || (Array.isArray(activeConversation?.messages) && activeConversation.messages.length === 0) ? (
                  <div className="flex flex-col items-center justify-center h-full text-center px-4">
                    <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mb-4">
                      <RiHeadphoneLine className="w-8 h-8 text-muted-foreground/50" />
                    </div>
                    <h3 className="font-serif font-semibold text-xl tracking-tight text-foreground mb-2">How can we help you today?</h3>
                    <p className="text-sm text-muted-foreground max-w-md leading-relaxed mb-6">
                      Ask a question about your account, report an issue, or get help with our products. Our AI support team will assist you instantly.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-lg">
                      {[
                        { icon: <RiSearchLine className="w-4 h-4" />, label: 'Search Knowledge Base', hint: 'Find answers fast' },
                        { icon: <RiTicketLine className="w-4 h-4" />, label: 'Create Support Ticket', hint: 'Get human help' },
                        { icon: <RiInformationLine className="w-4 h-4" />, label: 'Account Questions', hint: 'Billing & settings' }
                      ].map((item, idx) => (
                        <button key={idx} onClick={() => setInputValue(item.label)} className="flex flex-col items-center gap-2 p-4 bg-card backdrop-blur-[16px] border border-border/60 rounded-[0.875rem] hover:shadow-md hover:border-border transition-all text-left">
                          <div className="text-muted-foreground">{item.icon}</div>
                          <span className="text-xs font-medium text-foreground text-center">{item.label}</span>
                          <span className="text-[10px] text-muted-foreground">{item.hint}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="max-w-3xl mx-auto space-y-4">
                    {Array.isArray(activeConversation?.messages) && activeConversation.messages.map(msg => (
                      <div key={msg.id} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                        {msg.role === 'agent' && (
                          <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 mr-3 mt-1">
                            <RiRobot2Line className="w-4 h-4 text-muted-foreground" />
                          </div>
                        )}
                        <div className="max-w-[75%]">
                          <div className={cn('rounded-[0.875rem] px-4 py-3 shadow-sm', msg.role === 'user' ? 'bg-primary text-primary-foreground rounded-br-sm' : 'backdrop-blur-[16px] bg-white/75 border border-white/[0.18] rounded-tl-sm')}>
                            <div className={cn('text-sm leading-relaxed', msg.role === 'user' ? 'text-primary-foreground' : 'text-foreground')}>
                              {msg.role === 'user' ? msg.content : renderMarkdown(msg.content)}
                            </div>
                          </div>

                          {msg.role === 'agent' && Array.isArray(msg?.sources) && msg.sources.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {msg.sources.map((s, i) => (
                                <span key={i} className="inline-flex items-center gap-1 text-xs px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full border border-blue-100 hover:bg-blue-100 transition-colors cursor-default">
                                  <RiBookOpenLine className="w-3 h-3" />{s}
                                </span>
                              ))}
                            </div>
                          )}

                          {msg.role === 'agent' && msg.ticketInfo && (
                            <TicketCard ticketInfo={msg.ticketInfo} />
                          )}

                          {msg.role === 'agent' && msg.needsFollowup && (
                            <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-600">
                              <RiAlertLine className="w-3 h-3" />
                              Follow-up may be needed
                            </div>
                          )}

                          <p className={cn('text-[10px] mt-1.5 px-1', msg.role === 'user' ? 'text-right text-primary-foreground/50' : 'text-muted-foreground/60')}>
                            {formatTimestamp(msg.timestamp)}
                          </p>
                        </div>

                        {msg.role === 'user' && (
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 ml-3 mt-1">
                            <RiUser3Line className="w-4 h-4 text-primary" />
                          </div>
                        )}
                      </div>
                    ))}

                    {isTyping && <TypingIndicator />}

                    {errorMessage && (
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                          <RiErrorWarningLine className="w-4 h-4 text-red-600" />
                        </div>
                        <div className="bg-red-50 border border-red-200 rounded-[0.875rem] rounded-tl-sm px-4 py-3 max-w-[75%]">
                          <p className="text-sm text-red-700">{errorMessage}</p>
                          <button onClick={() => setErrorMessage(null)} className="mt-2 flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-800 transition-colors">
                            <RiRefreshLine className="w-3 h-3" />
                            Dismiss
                          </button>
                        </div>
                      </div>
                    )}

                    <div ref={chatEndRef} />
                  </div>
                )}
              </div>

              {/* Input Bar */}
              <div className="border-t border-border bg-background/80 backdrop-blur-[16px] px-4 sm:px-6 py-4">
                <div className="max-w-3xl mx-auto">
                  <div className="flex items-end gap-3 bg-card border border-border rounded-[0.875rem] px-4 py-3 shadow-sm focus-within:ring-2 focus-within:ring-ring/20 focus-within:border-ring/50 transition-all">
                    <textarea
                      ref={textareaRef}
                      value={inputValue}
                      onChange={handleInputChange}
                      onKeyDown={handleKeyDown}
                      placeholder="Ask a question..."
                      rows={1}
                      disabled={isTyping}
                      className="flex-1 resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none leading-relaxed max-h-[120px] disabled:opacity-50"
                    />
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={cn('text-[10px] tabular-nums', inputValue.length > 450 ? 'text-destructive' : 'text-muted-foreground/50')}>
                        {inputValue.length}/500
                      </span>
                      <button onClick={handleSend} disabled={!inputValue.trim() || isTyping} className="p-2 bg-primary text-primary-foreground rounded-xl hover:opacity-90 transition-opacity disabled:opacity-30 disabled:cursor-not-allowed">
                        {isTyping ? <RiLoader4Line className="w-4 h-4 animate-spin" /> : <RiSendPlaneFill className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-foreground/50 text-center mt-2">
                    AI-powered support. Press Enter to send, Shift+Enter for new line.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* HISTORY VIEW */
            <div className="flex-1 overflow-y-auto">
              {/* Filter Bar */}
              <div className="sticky top-0 z-10 bg-background/90 backdrop-blur-[16px] border-b border-border px-4 sm:px-6 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 flex-1 min-w-[200px] bg-card border border-border rounded-xl px-3 py-2">
                    <RiSearchLine className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <input
                      type="text"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder="Search conversations..."
                      className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                    />
                    {historySearch && (
                      <button onClick={() => setHistorySearch('')} className="text-muted-foreground hover:text-foreground">
                        <RiCloseLine className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <RiFilterLine className="w-4 h-4 text-muted-foreground" />
                      <select value={historyStatusFilter} onChange={(e) => setHistoryStatusFilter(e.target.value as 'all' | 'resolved' | 'escalated' | 'pending')} className="bg-card border border-border rounded-xl px-3 py-2 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring">
                        <option value="all">All Status</option>
                        <option value="resolved">Resolved</option>
                        <option value="escalated">Escalated</option>
                        <option value="pending">Pending</option>
                      </select>
                    </div>

                    <select value={historyDateFilter} onChange={(e) => setHistoryDateFilter(e.target.value as 'all' | 'today' | 'week' | 'month')} className="bg-card border border-border rounded-xl px-3 py-2 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring">
                      <option value="all">All Time</option>
                      <option value="today">Today</option>
                      <option value="week">This Week</option>
                      <option value="month">This Month</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* History List */}
              <div className="px-4 sm:px-6 py-4">
                {filteredHistory.length === 0 ? (
                  <div className="text-center py-16">
                    <RiHistoryLine className="w-12 h-12 text-muted-foreground/20 mx-auto mb-3" />
                    <h3 className="font-semibold text-foreground mb-1">No conversations found</h3>
                    <p className="text-sm text-muted-foreground">
                      {historySearch || historyStatusFilter !== 'all' || historyDateFilter !== 'all'
                        ? 'Try adjusting your filters'
                        : 'Start a conversation to see your history here'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 max-w-4xl mx-auto">
                    {filteredHistory.map(convo => {
                      const statusInfo = getStatusColor(convo.status)
                      const firstUserMsg = Array.isArray(convo.messages) ? convo.messages.find(m => m.role === 'user') : undefined
                      const lastAgentMsg = Array.isArray(convo.messages) ? [...convo.messages].reverse().find(m => m.role === 'agent') : undefined
                      const hasTicket = Array.isArray(convo.messages) && convo.messages.some(m => m.ticketInfo)
                      const ticketId = hasTicket && lastAgentMsg?.ticketInfo ? lastAgentMsg.ticketInfo.ticket_id : null

                      return (
                        <button key={convo.id} onClick={() => setDetailConversation(convo)} className="w-full text-left backdrop-blur-[16px] bg-white/75 border border-white/[0.18] rounded-[0.875rem] px-5 py-4 shadow-sm hover:shadow-md transition-all group">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <h4 className="font-medium text-sm text-foreground truncate">{convo.title}</h4>
                                <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium flex-shrink-0', statusInfo.bg, statusInfo.text)}>
                                  {statusInfo.icon}
                                  {convo.status.charAt(0).toUpperCase() + convo.status.slice(1)}
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground truncate">
                                {firstUserMsg ? truncateText(firstUserMsg.content, 80) : 'No messages'}
                              </p>
                              <div className="flex items-center gap-3 mt-2">
                                <span className="text-[10px] text-muted-foreground">{convo.createdAt.toLocaleDateString()}</span>
                                <span className="text-[10px] text-muted-foreground">{relativeTime(convo.updatedAt)}</span>
                                {convo.status === 'resolved' && (
                                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600">
                                    <RiBookOpenLine className="w-3 h-3" />KB Resolved
                                  </span>
                                )}
                                {ticketId && (
                                  <span className="inline-flex items-center gap-1 text-[10px] text-amber-600">
                                    <RiTicketLine className="w-3 h-3" />{ticketId}
                                  </span>
                                )}
                              </div>
                            </div>
                            <RiArrowRightSLine className="w-4 h-4 text-muted-foreground/40 group-hover:text-muted-foreground transition-colors flex-shrink-0 mt-1" />
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>

        {/* Detail Panel */}
        {detailConversation && (
          <ConversationDetailPanel conversation={detailConversation} onClose={() => setDetailConversation(null)} />
        )}
      </div>
    </ErrorBoundary>
  )
}
