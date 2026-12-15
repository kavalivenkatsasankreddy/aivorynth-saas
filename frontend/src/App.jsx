import { useEffect, useRef, useState } from 'react'
import WorkflowStudio from './WorkflowStudio'
import { downloadMarkdown, exportReportPdf } from './exportReport'
import { streamWorkflow } from './streamWorkflow'

const API =
  import.meta.env.VITE_API_URL ??
  (window.location.port === '5173' ? 'http://127.0.0.1:8000' : '')

const ICONS = {
  violet: '⌕',
  blue: '◈',
  orange: '✎',
}

const inputStyle = {
  width: '100%',
  padding: '11px 14px',
  borderRadius: '10px',
  border: '1px solid rgba(148, 163, 184, 0.22)',
  background: 'rgba(15, 23, 42, 0.75)',
  color: '#f8fafc',
  fontSize: '14px',
  outline: 'none',
  boxSizing: 'border-box',
}

const readOnlyFieldStyle = {
  padding: '11px 14px',
  borderRadius: '10px',
  border: '1px solid rgba(148, 163, 184, 0.14)',
  background: 'rgba(15, 23, 42, 0.45)',
  color: '#e2e8f0',
  fontSize: '14px',
  minHeight: '42px',
  display: 'flex',
  alignItems: 'center',
}

const PRICING_PLANS = [
  {
    name: 'Starter',
    price: '₹499',
    amount: 499,
    period: '/ month',
    tagline: 'For solo founders testing autonomous workflows.',
    features: [
      '3 Core Specialist Agents',
      '100 multi-agent runs / month',
      'Persistent SQLite task history',
      'Automatic model fallback',
    ],
    featured: false,
  },
  {
    name: 'Pro',
    price: '₹1,499',
    amount: 1499,
    period: '/ month',
    tagline: 'For growing teams building custom AI specialists.',
    features: [
      'Unlimited custom agents in Agent Studio',
      '500 multi-agent runs / month',
      'Custom system prompts & model selection',
      'Priority execution & full report export',
    ],
    featured: true,
  },
  {
    name: 'Enterprise',
    price: '₹4,999',
    amount: 4999,
    period: '/ month',
    tagline: 'For organizations scaling multi-department AI.',
    features: [
      'Unlimited runs & custom agent pipelines',
      'Visual Workflow Studio access',
      'Dedicated API keys & custom rate limits',
      'Team workspaces & audit logs',
    ],
    featured: false,
  },
]

const UPI_APPS = [
  { name: 'PhonePe', handle: '@ybl', badge: 'Pe', accent: '#6739b7' },
  { name: 'Google Pay', handle: '@okicici', badge: 'G', accent: '#2563eb' },
  { name: 'Paytm', handle: '@paytm', badge: 'Pt', accent: '#0284c7' },
  { name: 'Navi', handle: '@naviaxis', badge: 'N', accent: '#10b981' },
  { name: 'BHIM UPI', handle: '@upi', badge: 'B', accent: '#f97316' },
]

const POPULAR_BANKS = [
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India (SBI)',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Yes Bank',
]

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('aivorynth_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [view, setView] = useState(() => (localStorage.getItem('aivorynth_user') ? 'workspace' : 'landing'))
  const [selectedPlan, setSelectedPlan] = useState('Pro')

  // Checkout / Payment state
  const [paymentMethod, setPaymentMethod] = useState('upi')
  const [upiApp, setUpiApp] = useState('PhonePe')
  const [upiId, setUpiId] = useState('')
  const [selectedBank, setSelectedBank] = useState('HDFC Bank')
  const [cardNumber, setCardNumber] = useState('')
  const [cardName, setCardName] = useState('')
  const [cardExpiry, setCardExpiry] = useState('')
  const [cardCvv, setCardCvv] = useState('')
  const [paymentProcessing, setPaymentProcessing] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  const [paymentReceipt, setPaymentReceipt] = useState(null)

  // Auth mode: 'signin' | 'register' | 'forgot'
  const [authMode, setAuthMode] = useState('signin')
  const [authSubmitting, setAuthSubmitting] = useState(false)
  const [authNotice, setAuthNotice] = useState('')
  const [loginError, setLoginError] = useState('')

  // Sign In form state
  const [loginIdentifier, setLoginIdentifier] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  // Register form state
  const [regFullName, setRegFullName] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regMobile, setRegMobile] = useState('')
  const [regCompany, setRegCompany] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regConfirmPassword, setRegConfirmPassword] = useState('')

  // Forgot Password form state
  const [forgotIdentifier, setForgotIdentifier] = useState('')
  const [forgotNewPassword, setForgotNewPassword] = useState('')
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('')

  // Profile page edit state
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileFullName, setProfileFullName] = useState('')
  const [profileEmail, setProfileEmail] = useState('')
  const [profileMobile, setProfileMobile] = useState('')
  const [profileCompany, setProfileCompany] = useState('')
  const [profilePhoto, setProfilePhoto] = useState('')
  const [profileError, setProfileError] = useState('')
  const [profileSuccess, setProfileSuccess] = useState('')

  // Workspace state
  const [activeTab, setActiveTab] = useState('overview')
  const [objective, setObjective] = useState('')
  const [tasks, setTasks] = useState([])
  const [agents, setAgents] = useState([])
  const [selectedAgentIds, setSelectedAgentIds] = useState([])
  const [activeTask, setActiveTask] = useState(null)
  const [loading, setLoading] = useState(false)
  const [overviewProgress, setOverviewProgress] = useState([])
  const [error, setError] = useState('')
  const [apiStatus, setApiStatus] = useState('Checking')
  const [demoMode, setDemoMode] = useState(true)
  const [primaryModel, setPrimaryModel] = useState('gemini-3.8-flash')
  const submittingRef = useRef(false)

  // Agent Studio form state (Create + Edit)
  const [editingAgentId, setEditingAgentId] = useState(null)
  const [agentName, setAgentName] = useState('')
  const [agentRole, setAgentRole] = useState('')
  const [agentInstructions, setAgentInstructions] = useState('')
  const [agentModel, setAgentModel] = useState('gemini-3.8-flash')
  const [agentColor, setAgentColor] = useState('violet')
  const [agentSaving, setAgentSaving] = useState(false)
  const [agentError, setAgentError] = useState('')
  const [agentSuccess, setAgentSuccess] = useState('')

  const activePlanObj = PRICING_PLANS.find(p => p.name === selectedPlan) || PRICING_PLANS[1]

  function persistSession(accountObj) {
    localStorage.setItem('aivorynth_user', JSON.stringify(accountObj))
    setUser(accountObj)
    syncProfileForm(accountObj)
  }

  async function refreshUserSession(userId) {
    if (!userId) return
    try {
      const response = await fetch(`${API}/api/auth/users/${userId}`)
      if (response.status === 404) {
        localStorage.removeItem('aivorynth_user')
        setUser(null)
        setView('landing')
        return
      }
      if (!response.ok) return
      const freshUser = await response.json()
      persistSession(freshUser)
    } catch {
      // Keep cached session if backend is temporarily unreachable
    }
  }

  async function loadHealth() {
    try {
      const response = await fetch(`${API}/api/health`)
      if (!response.ok) return
      const data = await response.json()
      setDemoMode(Boolean(data.demo_mode))
      if (data.primary_model) setPrimaryModel(data.primary_model)
    } catch {
      // Handled by loadTasks status check
    }
  }

  async function toggleExecutionMode() {
    try {
      const nextMode = !demoMode
      const response = await fetch(`${API}/api/settings/demo-mode`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demo_mode: nextMode }),
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data.detail || 'Could not switch execution mode')
        return
      }
      setDemoMode(Boolean(data.demo_mode))
      setError('')
    } catch {
      setError('Could not reach backend to toggle execution mode.')
    }
  }

  async function loadTasks() {
    try {
      const response = await fetch(`${API}/api/tasks`)
      if (!response.ok) throw new Error('Could not load task history')
      setTasks(await response.json())
      setApiStatus('Connected')
    } catch {
      setApiStatus('Offline')
    }
  }

  async function loadAgents(selectAll = false) {
    try {
      const response = await fetch(`${API}/api/agents`)
      if (!response.ok) return
      const data = await response.json()
      setAgents(data)
      if (selectAll || selectedAgentIds.length === 0) {
        setSelectedAgentIds(data.map(a => a.id))
      }
    } catch {
      // Handled by loadTasks status check
    }
  }

  useEffect(() => {
    if (view === 'workspace') {
      loadHealth()
      loadTasks()
      loadAgents(true)
      if (user?.id) {
        refreshUserSession(user.id)
      }
    }
  }, [view])

  function syncProfileForm(account) {
    setProfileFullName(account?.fullName || account?.name || '')
    setProfileEmail(account?.email || '')
    setProfileMobile(account?.mobile || '')
    setProfileCompany(account?.company || '')
    setProfilePhoto(account?.photo || '')
    setProfileError('')
    setProfileSuccess('')
    setIsEditingProfile(false)
  }

  function openProfileTab() {
    syncProfileForm(user)
    setActiveTab('profile')
  }

  function startWithPlan(planName) {
    setSelectedPlan(planName)
    setPaymentError('')
    setLoginError('')
    setView('checkout')
  }

  function selectUpiProvider(app) {
    setUpiApp(app.name)
    setPaymentError('')
    if (upiId.includes('@')) {
      const prefix = upiId.split('@')[0]
      setUpiId(`${prefix}${app.handle}`)
    }
  }

  function formatCardNumber(value) {
    const digits = value.replace(/\D/g, '').slice(0, 16)
    return digits.replace(/(.{4})/g, '$1 ').trim()
  }

  function formatExpiry(value) {
    const digits = value.replace(/\D/g, '').slice(0, 4)
    if (digits.length >= 3) return `${digits.slice(0, 2)}/${digits.slice(2)}`
    return digits
  }

  function handlePaymentSubmit(event) {
    event.preventDefault()
    setPaymentError('')

    let methodSummary = ''

    if (paymentMethod === 'upi') {
      const cleaned = upiId.trim()
      const currentAppObj = UPI_APPS.find(a => a.name === upiApp) || UPI_APPS[0]
      const isTenDigitPhone = /^\d{10}$/.test(cleaned)
      if (!isTenDigitPhone && (!cleaned.includes('@') || cleaned.length < 5)) {
        setPaymentError(`Enter a valid ${upiApp} UPI ID (e.g., name${currentAppObj.handle}) or 10-digit mobile number.`)
        return
      }
      const resolvedId = isTenDigitPhone ? `${cleaned}${currentAppObj.handle}` : cleaned
      methodSummary = `UPI · ${upiApp} (${resolvedId})`
    } else if (paymentMethod === 'netbanking') {
      if (!selectedBank) {
        setPaymentError('Please choose your bank to proceed.')
        return
      }
      methodSummary = `Net Banking · ${selectedBank}`
    } else if (paymentMethod === 'debit' || paymentMethod === 'credit') {
      const label = paymentMethod === 'debit' ? 'Debit Card' : 'Credit Card'
      const rawDigits = cardNumber.replace(/\s/g, '')
      if (rawDigits.length < 12) {
        setPaymentError(`Enter a valid ${label.toLowerCase()} number (12–16 digits).`)
        return
      }
      if (cardName.trim().length < 2) {
        setPaymentError('Enter the cardholder name printed on the card.')
        return
      }
      if (cardExpiry.trim().length < 5) {
        setPaymentError('Enter a valid expiry date in MM/YY format.')
        return
      }
      if (cardCvv.trim().length < 3) {
        setPaymentError('Enter a valid 3 or 4-digit CVV.')
        return
      }
      methodSummary = `${label} ending in ${rawDigits.slice(-4)}`
    }

    setPaymentProcessing(true)
    setTimeout(async () => {
      const txId = `PAY-${Math.random().toString(36).substring(2, 8).toUpperCase()}`
      const receipt = {
        plan: activePlanObj.name,
        price: activePlanObj.price,
        methodLabel: methodSummary,
        txId,
      }
      setPaymentReceipt(receipt)

      if (user?.id) {
        try {
          const response = await fetch(`${API}/api/auth/plan/${user.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              plan: activePlanObj.name,
              payment_method: methodSummary,
            }),
          })
          const data = await response.json()
          if (!response.ok) throw new Error(data.detail || 'Could not update subscription plan')
          persistSession(data)
          setProfileSuccess(`Plan updated to ${activePlanObj.name} (${methodSummary}) in SQLite.`)
          setActiveTab('profile')
          setView('workspace')
        } catch (err) {
          setPaymentError(err.message)
        } finally {
          setPaymentProcessing(false)
        }
      } else {
        setPaymentProcessing(false)
        setAuthMode('register')
        setView('login')
      }
    }, 650)
  }

  function establishSession(accountObj) {
    persistSession(accountObj)
    setLoginError('')
    setAuthNotice('')
    setActiveTab('overview')
    setView('workspace')
  }

  async function handleRegisterSubmit(event) {
    event.preventDefault()
    setLoginError('')
    setAuthNotice('')

    const name = regFullName.trim()
    const email = regEmail.trim().toLowerCase()
    const mobile = regMobile.replace(/\D/g, '')
    const company = regCompany.trim()

    if (name.length < 2) {
      setLoginError('Please enter your full name.')
      return
    }
    if (!email.includes('@') || !email.includes('.')) {
      setLoginError('Please enter a valid email address.')
      return
    }
    if (mobile.length !== 10) {
      setLoginError('Please enter a valid 10-digit mobile number.')
      return
    }
    if (regPassword.length < 6) {
      setLoginError('Create a password with at least 6 characters.')
      return
    }
    if (regPassword !== regConfirmPassword) {
      setLoginError('Passwords do not match. Re-enter the same password.')
      return
    }

    setAuthSubmitting(true)
    try {
      const response = await fetch(`${API}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: name,
          email,
          mobile,
          company: company || 'My Workspace',
          password: regPassword,
          plan: paymentReceipt?.plan || selectedPlan || 'Starter',
          payment_method: paymentReceipt?.methodLabel || 'Free Trial',
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Registration failed')
      establishSession(data)
    } catch (err) {
      setLoginError(err.message)
    } finally {
      setAuthSubmitting(false)
    }
  }

  async function handleSignInSubmit(event) {
    event.preventDefault()
    setLoginError('')
    setAuthNotice('')

    const rawId = loginIdentifier.trim()
    if (!rawId || !loginPassword) {
      setLoginError('Enter your email or mobile number and your password.')
      return
    }

    setAuthSubmitting(true)
    try {
      const response = await fetch(`${API}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: rawId,
          password: loginPassword,
          plan: paymentReceipt?.plan || null,
          payment_method: paymentReceipt?.methodLabel || null,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Sign in failed')
      establishSession(data)
    } catch (err) {
      setLoginError(err.message)
    } finally {
      setAuthSubmitting(false)
    }
  }

  async function handleForgotPasswordSubmit(event) {
    event.preventDefault()
    setLoginError('')
    setAuthNotice('')

    const rawId = forgotIdentifier.trim()
    if (!rawId) {
      setLoginError('Enter your registered email address or 10-digit mobile number.')
      return
    }
    if (forgotNewPassword.length < 6) {
      setLoginError('New password must be at least 6 characters.')
      return
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setLoginError('New passwords do not match.')
      return
    }

    setAuthSubmitting(true)
    try {
      const response = await fetch(`${API}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: rawId,
          new_password: forgotNewPassword,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Password reset failed')

      setLoginIdentifier(rawId)
      setLoginPassword('')
      setForgotIdentifier('')
      setForgotNewPassword('')
      setForgotConfirmPassword('')
      setAuthMode('signin')
      setAuthNotice('Password updated in SQLite. Sign in with your new password.')
    } catch (err) {
      setLoginError(err.message)
    } finally {
      setAuthSubmitting(false)
    }
  }

  async function handleDemoSignIn() {
    setLoginError('')
    setAuthSubmitting(true)
    try {
      const response = await fetch(`${API}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'demo@aivorynth.ai',
          password: 'demo1234',
          plan: paymentReceipt?.plan || null,
          payment_method: paymentReceipt?.methodLabel || null,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Demo sign in failed')
      establishSession(data)
    } catch (err) {
      setLoginError(`${err.message}. Check that the FastAPI backend is running.`)
    } finally {
      setAuthSubmitting(false)
    }
  }

  function handleSignOut() {
    localStorage.removeItem('aivorynth_user')
    setUser(null)
    setActiveTask(null)
    setPaymentReceipt(null)
    setAuthMode('signin')
    setView('landing')
  }

  function handlePhotoUpload(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      setProfileError('Please select an image smaller than 2 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProfilePhoto(reader.result)
        setProfileError('')
      }
    }
    reader.readAsDataURL(file)
  }

  async function handleSaveProfile(event) {
    event.preventDefault()
    setProfileError('')
    setProfileSuccess('')

    const name = profileFullName.trim()
    const email = profileEmail.trim().toLowerCase()
    const mobile = profileMobile.replace(/\D/g, '')
    const company = profileCompany.trim()

    if (name.length < 2) {
      setProfileError('Full name must be at least 2 characters.')
      return
    }
    if (!email.includes('@') || !email.includes('.')) {
      setProfileError('Please enter a valid email address.')
      return
    }
    if (mobile.length !== 10) {
      setProfileError('Mobile number must be exactly 10 digits.')
      return
    }

    if (!user?.id) {
      setProfileError('Session expired. Please sign out and sign in again.')
      return
    }

    setProfileSaving(true)
    try {
      const response = await fetch(`${API}/api/auth/profile/${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: name,
          email,
          mobile,
          company: company || 'My Workspace',
          photo: profilePhoto,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not save profile')

      persistSession(data)
      setProfileSuccess('Profile details saved to SQLite database.')
    } catch (err) {
      setProfileError(err.message)
    } finally {
      setProfileSaving(false)
    }
  }

  function toggleAgentSelection(id) {
    setSelectedAgentIds(prev => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev
        return prev.filter(item => item !== id)
      }
      return [...prev, id]
    })
  }

  async function submitTask(event) {
    event.preventDefault()
    if (submittingRef.current || loading) return

    if (objective.trim().length < 8) {
      setError('Please enter an objective with at least 8 characters.')
      return
    }

    const orderedSelected = agents.filter(a => selectedAgentIds.includes(a.id))
    setOverviewProgress(
      orderedSelected.map(a => ({ id: a.id, name: a.name, status: 'pending' }))
    )

    submittingRef.current = true
    setLoading(true)
    setError('')
    setActiveTask(null)
    try {
      const completed = await streamWorkflow({
        apiBase: API,
        objective,
        agentIds: selectedAgentIds,
        onEvent: evt => {
          if (evt.type === 'agent_start' && evt.agent) {
            setOverviewProgress(prev =>
              prev.map(step =>
                step.id === evt.agent.id ? { ...step, status: 'running' } : step
              )
            )
          } else if (evt.type === 'agent_done' && evt.agent) {
            setOverviewProgress(prev =>
              prev.map(step =>
                step.id === evt.agent.id ? { ...step, status: 'done' } : step
              )
            )
          }
        },
      })
      setActiveTask(completed)
      setObjective('')
      await loadTasks()
    } catch (err) {
      setOverviewProgress(prev =>
        prev.map(step => (step.status === 'running' ? { ...step, status: 'error' } : step))
      )
      setError(`${err.message}. Check that the FastAPI backend is running.`)
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }

  function startEditingAgent(agent) {
    setEditingAgentId(agent.id)
    setAgentName(agent.name)
    setAgentRole(agent.role)
    setAgentInstructions(agent.instructions)
    setAgentModel(agent.model || 'gemini-3.8-flash')
    setAgentColor(agent.color || 'violet')
    setAgentError('')
    setAgentSuccess('')
    setActiveTab('studio')
    setTimeout(() => {
      document.getElementById('agent-studio-form')?.scrollIntoView({ behavior: 'smooth' })
    }, 50)
  }

  function cancelEditingAgent() {
    setEditingAgentId(null)
    setAgentName('')
    setAgentRole('')
    setAgentInstructions('')
    setAgentModel('gemini-3.8-flash')
    setAgentColor('violet')
    setAgentError('')
  }

  async function handleSaveAgent(event) {
    event.preventDefault()
    setAgentError('')
    setAgentSuccess('')

    if (agentName.trim().length < 2 || agentRole.trim().length < 2 || agentInstructions.trim().length < 10) {
      setAgentError('Fill in Name, Role, and at least 10 characters of instructions.')
      return
    }

    setAgentSaving(true)
    try {
      const isEdit = Boolean(editingAgentId)
      const endpoint = isEdit ? `${API}/api/agents/${editingAgentId}` : `${API}/api/agents`
      const method = isEdit ? 'PUT' : 'POST'

      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: agentName,
          role: agentRole,
          instructions: agentInstructions,
          model: agentModel,
          color: agentColor,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not save agent')

      setEditingAgentId(null)
      setAgentName('')
      setAgentRole('')
      setAgentInstructions('')
      setAgentModel('gemini-3.8-flash')
      setAgentColor('violet')
      setAgentSuccess(
        isEdit
          ? `Updated "${data.name}" in SQLite.`
          : `Created "${data.name}" and added it to your active team.`
      )
      await loadAgents(!isEdit)
    } catch (err) {
      setAgentError(err.message)
    } finally {
      setAgentSaving(false)
    }
  }

  async function handleDeleteAgent(id) {
    try {
      const response = await fetch(`${API}/api/agents/${id}`, { method: 'DELETE' })
      if (!response.ok) return
      if (editingAgentId === id) cancelEditingAgent()
      setSelectedAgentIds(prev => prev.filter(item => item !== id))
      await loadAgents(false)
    } catch {
      // Ignore network errors
    }
  }

  function goToSection(sectionId) {
    setActiveTab('overview')
    setTimeout(() => {
      const el = document.getElementById(sectionId)
      if (sectionId === 'objective') el?.focus()
      else el?.scrollIntoView({ behavior: 'smooth' })
    }, 50)
  }

  // ==================================================
  // VIEW 1: PUBLIC SAAS LANDING PAGE
  // ==================================================
  if (view === 'landing') {
    return (
      <div style={{ minHeight: '100vh', background: '#070b14', color: '#f8fafc' }}>
        <header
          style={{
            maxWidth: '1120px',
            margin: '0 auto',
            padding: '20px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid rgba(148, 163, 184, 0.12)',
          }}
        >
          <div className="brand" style={{ margin: 0 }}>
            <span className="brand-mark">A</span>
            <span>AIVORYNTH</span>
          </div>

          <nav style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <a href="#features" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: '14px' }}>Platform</a>
            <a href="#pricing" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: '14px' }}>Pricing</a>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signin')
                setLoginError('')
                setView('login')
              }}
              style={{
                background: 'transparent',
                border: '1px solid rgba(148, 163, 184, 0.25)',
                color: '#e2e8f0',
                padding: '8px 16px',
                borderRadius: '10px',
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Sign in
            </button>
            <button
              type="button"
              className="run-button"
              onClick={() => (user ? setView('workspace') : startWithPlan('Pro'))}
            >
              {user ? 'Open Workspace →' : 'Get Started →'}
            </button>
          </nav>
        </header>

        <main style={{ maxWidth: '1120px', margin: '0 auto', padding: '64px 24px 80px' }}>
          <section style={{ textAlign: 'center', maxWidth: '760px', margin: '0 auto 72px' }}>
            <div className="eyebrow" style={{ marginBottom: '14px' }}>AUTONOMOUS MULTI-AGENT SAAS PLATFORM</div>
            <h1 style={{ fontSize: '46px', lineHeight: 1.12, margin: '0 0 18px', fontWeight: 700 }}>
              Deploy AI specialist teams that turn goals into{' '}
              <span style={{ color: '#818cf8' }}>finished deliverables.</span>
            </h1>
            <p style={{ color: '#94a3b8', fontSize: '17px', lineHeight: 1.6, margin: '0 0 28px' }}>
              Coordinate Research, Strategy, Writer, and custom domain agents in one structured pipeline—with persistent execution history and resilient model routing.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="run-button"
                style={{ padding: '12px 24px', fontSize: '15px' }}
                onClick={() => (user ? setView('workspace') : startWithPlan('Pro'))}
              >
                Launch AI Workspace →
              </button>
              <a
                href="#pricing"
                style={{
                  padding: '12px 22px',
                  borderRadius: '12px',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  color: '#e2e8f0',
                  textDecoration: 'none',
                  fontSize: '14px',
                  fontWeight: 500,
                }}
              >
                View Plans
              </a>
            </div>
          </section>

          <section id="features" style={{ marginBottom: '80px' }}>
            <div style={{ textAlign: 'center', marginBottom: '32px' }}>
              <div className="eyebrow">PLATFORM MODULES</div>
              <h2 style={{ fontSize: '28px', margin: '8px 0 0' }}>Built for real operational execution</h2>
            </div>

            <div className="agent-grid">
              <article className="agent-card">
                <div className="agent-icon violet">⌕</div>
                <div className="agent-name">Sequential Agent Pipelines</div>
                <div className="agent-role">Context-aware handoffs</div>
                <p>Each agent builds directly on the previous specialist’s output—turning raw objectives into structured research, strategy, and final copy.</p>
              </article>

              <article className="agent-card">
                <div className="agent-icon blue">✦</div>
                <div className="agent-name">Custom Agent Studio</div>
                <div className="agent-role">No-code specialist builder</div>
                <p>Create financial analysts, SEO strategists, or product reviewers with tailored instructions and toggle them into any workflow run.</p>
              </article>

              <article className="agent-card">
                <div className="agent-icon orange">◷</div>
                <div className="agent-name">Resilient Execution Engine</div>
                <div className="agent-role">Persistence & model fallback</div>
                <p>Automatic retry handling, fallback model routing, and SQLite audit history ensure every deliverable is saved and reproducible.</p>
              </article>
            </div>
          </section>

          <section id="pricing">
            <div style={{ textAlign: 'center', marginBottom: '36px' }}>
              <div className="eyebrow">SIMPLE COMMERCIAL PRICING</div>
              <h2 style={{ fontSize: '28px', margin: '8px 0 8px' }}>Start small, scale your AI workforce</h2>
              <p style={{ color: '#94a3b8', margin: 0 }}>Select a plan to configure UPI, Net Banking, or Card billing.</p>
            </div>

            <div className="agent-grid">
              {PRICING_PLANS.map(plan => (
                <article
                  key={plan.name}
                  className="agent-card"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    border: plan.featured
                      ? '1px solid rgba(129, 140, 248, 0.65)'
                      : '1px solid rgba(148, 163, 184, 0.14)',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <strong style={{ fontSize: '18px' }}>{plan.name}</strong>
                      {plan.featured && <span className="tag">MOST POPULAR</span>}
                    </div>
                    <div style={{ marginBottom: '10px' }}>
                      <span style={{ fontSize: '32px', fontWeight: 700 }}>{plan.price}</span>
                      <span className="muted" style={{ fontSize: '13px', marginLeft: '4px' }}>{plan.period}</span>
                    </div>
                    <p style={{ marginBottom: '18px' }}>{plan.tagline}</p>
                    <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 24px', display: 'grid', gap: '8px', fontSize: '13px', color: '#cbd5e1' }}>
                      {plan.features.map(feat => (
                        <li key={feat}>✓ {feat}</li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    className="run-button"
                    style={{ width: '100%', justifyContent: 'center' }}
                    onClick={() => startWithPlan(plan.name)}
                  >
                    Choose {plan.name} →
                  </button>
                </article>
              ))}
            </div>
          </section>
        </main>

        <footer style={{ textAlign: 'center', padding: '24px', borderTop: '1px solid rgba(148, 163, 184, 0.12)', color: '#64748b', fontSize: '12px' }}>
          AIVORYNTH · AUTONOMOUS INTELLIGENCE SAAS PLATFORM
        </footer>
      </div>
    )
  }

  // ==================================================
  // VIEW 2: CHECKOUT & PAYMENT METHOD SELECTION
  // ==================================================
  if (view === 'checkout') {
    const selectedUpiObj = UPI_APPS.find(a => a.name === upiApp) || UPI_APPS[0]
    const methodTabs = [
      { id: 'upi', label: 'UPI', sub: 'PhonePe, GPay, Paytm, Navi' },
      { id: 'netbanking', label: 'Net Banking', sub: 'All Indian banks' },
      { id: 'debit', label: 'Debit Card', sub: 'Visa, Mastercard, RuPay' },
      { id: 'credit', label: 'Credit Card', sub: 'Instant activation' },
    ]

    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#070b14',
          color: '#f8fafc',
          padding: '32px 24px 64px',
        }}
      >
        <div style={{ maxWidth: '940px', margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '28px' }}>
            <div className="brand" style={{ margin: 0, cursor: 'pointer' }} onClick={() => setView('landing')}>
              <span className="brand-mark">A</span>
              <span>AIVORYNTH</span>
            </div>
            <button
              type="button"
              className="text-button"
              onClick={() => (user ? setView('workspace') : setView('landing'))}
            >
              ← {user ? 'Back to Workspace' : 'Change Plan'}
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', alignItems: 'start' }}>
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.85)',
                border: '1px solid rgba(148, 163, 184, 0.16)',
                borderRadius: '18px',
                padding: '28px',
              }}
            >
              <div className="eyebrow" style={{ marginBottom: '6px' }}>STEP 1 OF 2 · BILLING & PAYMENT</div>
              <h2 style={{ margin: '0 0 6px', fontSize: '22px' }}>Complete your subscription</h2>
              <p className="muted" style={{ margin: '0 0 20px', fontSize: '13px' }}>
                Select a payment option below to activate your {activePlanObj.name} workspace.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '22px' }}>
                {methodTabs.map(tab => {
                  const isActive = paymentMethod === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(tab.id)
                        setPaymentError('')
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '12px 14px',
                        borderRadius: '12px',
                        cursor: 'pointer',
                        border: isActive ? '1px solid rgba(129, 140, 248, 0.8)' : '1px solid rgba(148, 163, 184, 0.18)',
                        background: isActive ? 'rgba(99, 102, 241, 0.16)' : 'rgba(15, 23, 42, 0.55)',
                        color: '#f8fafc',
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: '14px', color: isActive ? '#c7d2fe' : '#e2e8f0' }}>
                        {tab.label}
                      </div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>{tab.sub}</div>
                    </button>
                  )
                })}
              </div>

              <form onSubmit={handlePaymentSubmit} style={{ display: 'grid', gap: '16px' }}>
                {paymentMethod === 'upi' && (
                  <>
                    <div>
                      <label className="muted" style={{ display: 'block', marginBottom: '8px', fontSize: '12px' }}>
                        Choose UPI App
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))', gap: '8px' }}>
                        {UPI_APPS.map(app => {
                          const selected = upiApp === app.name
                          return (
                            <button
                              key={app.name}
                              type="button"
                              onClick={() => selectUpiProvider(app)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                padding: '10px 12px',
                                borderRadius: '10px',
                                cursor: 'pointer',
                                border: selected ? '1px solid rgba(129, 140, 248, 0.85)' : '1px solid rgba(148, 163, 184, 0.2)',
                                background: selected ? 'rgba(99, 102, 241, 0.2)' : 'rgba(15, 23, 42, 0.6)',
                                color: '#f8fafc',
                                fontSize: '13px',
                                fontWeight: selected ? 600 : 400,
                              }}
                            >
                              <span
                                style={{
                                  width: '22px',
                                  height: '22px',
                                  borderRadius: '6px',
                                  background: app.accent,
                                  color: '#fff',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  flexShrink: 0,
                                }}
                              >
                                {app.badge}
                              </span>
                              <span>{app.name}</span>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>
                        {upiApp} UPI ID or Mobile Number
                      </label>
                      <input
                        style={inputStyle}
                        value={upiId}
                        onChange={e => setUpiId(e.target.value)}
                        placeholder={`e.g., founder${selectedUpiObj.handle} or 9876543210`}
                      />
                      <small style={{ display: 'block', marginTop: '6px', color: '#94a3b8', fontSize: '11px' }}>
                        You will receive a collect request inside your <strong>{upiApp}</strong> app.
                      </small>
                    </div>
                  </>
                )}

                {paymentMethod === 'netbanking' && (
                  <div>
                    <label className="muted" style={{ display: 'block', marginBottom: '8px', fontSize: '12px' }}>
                      Popular Banks
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '12px' }}>
                      {POPULAR_BANKS.map(bank => {
                        const active = selectedBank === bank
                        return (
                          <button
                            key={bank}
                            type="button"
                            onClick={() => setSelectedBank(bank)}
                            style={{
                              padding: '10px 12px',
                              borderRadius: '10px',
                              textAlign: 'left',
                              cursor: 'pointer',
                              fontSize: '12px',
                              border: active ? '1px solid rgba(129, 140, 248, 0.8)' : '1px solid rgba(148, 163, 184, 0.2)',
                              background: active ? 'rgba(99, 102, 241, 0.18)' : 'rgba(15, 23, 42, 0.6)',
                              color: active ? '#e0e7ff' : '#cbd5e1',
                            }}
                          >
                            {active ? '● ' : '○ '}{bank}
                          </button>
                        )
                      })}
                    </div>

                    <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>
                      Or Select Another Bank
                    </label>
                    <select style={inputStyle} value={selectedBank} onChange={e => setSelectedBank(e.target.value)}>
                      {POPULAR_BANKS.map(bank => (
                        <option key={bank} value={bank}>{bank}</option>
                      ))}
                      <option value="Punjab National Bank">Punjab National Bank</option>
                      <option value="Bank of Baroda">Bank of Baroda</option>
                      <option value="IndusInd Bank">IndusInd Bank</option>
                      <option value="Federal Bank">Federal Bank</option>
                    </select>
                  </div>
                )}

                {(paymentMethod === 'debit' || paymentMethod === 'credit') && (
                  <>
                    <div>
                      <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>
                        {paymentMethod === 'debit' ? 'Debit Card Number' : 'Credit Card Number'}
                      </label>
                      <input
                        style={inputStyle}
                        value={cardNumber}
                        onChange={e => setCardNumber(formatCardNumber(e.target.value))}
                        placeholder="4532 8910 2345 6789"
                      />
                    </div>

                    <div>
                      <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>
                        Cardholder Name
                      </label>
                      <input
                        style={inputStyle}
                        value={cardName}
                        onChange={e => setCardName(e.target.value)}
                        placeholder="Name as shown on card"
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div>
                        <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>
                          Expiry Date
                        </label>
                        <input
                          style={inputStyle}
                          value={cardExpiry}
                          onChange={e => setCardExpiry(formatExpiry(e.target.value))}
                          placeholder="MM/YY"
                        />
                      </div>
                      <div>
                        <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>
                          CVV
                        </label>
                        <input
                          type="password"
                          maxLength={4}
                          style={inputStyle}
                          value={cardCvv}
                          onChange={e => setCardCvv(e.target.value.replace(/\D/g, ''))}
                          placeholder="•••"
                        />
                      </div>
                    </div>
                  </>
                )}

                {paymentError && <div className="error" style={{ marginTop: 0 }}>{paymentError}</div>}

                <button
                  type="submit"
                  className="run-button"
                  disabled={paymentProcessing}
                  style={{ width: '100%', justifyContent: 'center', padding: '12px 18px', fontSize: '15px', marginTop: '4px' }}
                >
                  {paymentProcessing ? 'Processing payment…' : `Pay ${activePlanObj.price} & Continue →`}
                </button>
              </form>

              {!user && (
                <div style={{ marginTop: '14px', textAlign: 'center' }}>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setPaymentReceipt(null)
                      setAuthMode('signin')
                      setView('login')
                    }}
                  >
                    Skip payment for now (Continue with Free Demo Trial)
                  </button>
                </div>
              )}
            </div>

            <div
              style={{
                background: 'rgba(15, 23, 42, 0.85)',
                border: '1px solid rgba(148, 163, 184, 0.16)',
                borderRadius: '18px',
                padding: '28px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <span className="eyebrow">ORDER SUMMARY</span>
                <span className="tag">{activePlanObj.name.toUpperCase()} TIER</span>
              </div>

              <h3 style={{ margin: '0 0 6px', fontSize: '20px' }}>Aivorynth {activePlanObj.name} Plan</h3>
              <p className="muted" style={{ margin: '0 0 18px', fontSize: '13px' }}>{activePlanObj.tagline}</p>

              <div style={{ borderTop: '1px solid rgba(148, 163, 184, 0.14)', borderBottom: '1px solid rgba(148, 163, 184, 0.14)', padding: '14px 0', marginBottom: '18px', display: 'grid', gap: '10px', fontSize: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="muted">Monthly subscription</span>
                  <span>{activePlanObj.price}.00</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="muted">GST (Included)</span>
                  <span>₹0.00</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '16px', paddingTop: '6px' }}>
                  <span>Total Payable</span>
                  <span style={{ color: '#818cf8' }}>{activePlanObj.price}</span>
                </div>
              </div>

              <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '10px', fontWeight: 600 }}>
                INCLUDED IN YOUR PLAN:
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 20px', display: 'grid', gap: '8px', fontSize: '13px', color: '#cbd5e1' }}>
                {activePlanObj.features.map(item => (
                  <li key={item}>✓ {item}</li>
                ))}
              </ul>

              <div style={{ padding: '12px', borderRadius: '10px', background: 'rgba(30, 41, 59, 0.55)', fontSize: '12px', color: '#94a3b8', lineHeight: 1.5 }}>
                Supported methods: UPI (PhonePe, Google Pay, Paytm, Navi), Net Banking, Debit Cards & Credit Cards.
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ==================================================
  // VIEW 3: CLEAN DESKTOP AUTHENTICATION (SIGN IN / REGISTER / FORGOT)
  // ==================================================
  if (view === 'login') {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#070b14',
          color: '#f8fafc',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '450px',
            background: 'rgba(15, 23, 42, 0.88)',
            border: '1px solid rgba(148, 163, 184, 0.16)',
            borderRadius: '18px',
            padding: '32px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <div className="brand" style={{ margin: 0 }}>
              <span className="brand-mark">A</span>
              <span>AIVORYNTH</span>
            </div>
            <span className="tag">{selectedPlan.toUpperCase()} PLAN</span>
          </div>

          {paymentReceipt && (
            <div
              style={{
                marginBottom: '18px',
                padding: '12px 14px',
                borderRadius: '10px',
                background: 'rgba(16, 185, 129, 0.14)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                color: '#6ee7b7',
                fontSize: '12px',
                lineHeight: 1.5,
              }}
            >
              <strong>✓ Payment Confirmed ({paymentReceipt.price})</strong>
              <div>{paymentReceipt.methodLabel} · Ref: {paymentReceipt.txId}</div>
            </div>
          )}

          {authMode !== 'forgot' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px',
                padding: '4px',
                borderRadius: '12px',
                background: 'rgba(15, 23, 42, 0.9)',
                border: '1px solid rgba(148, 163, 184, 0.16)',
                marginBottom: '22px',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin')
                  setLoginError('')
                  setAuthNotice('')
                }}
                style={{
                  padding: '9px 12px',
                  borderRadius: '9px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: 600,
                  background: authMode === 'signin' ? 'rgba(99, 102, 241, 0.28)' : 'transparent',
                  color: authMode === 'signin' ? '#e0e7ff' : '#94a3b8',
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register')
                  setLoginError('')
                  setAuthNotice('')
                }}
                style={{
                  padding: '9px 12px',
                  borderRadius: '9px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: 600,
                  background: authMode === 'register' ? 'rgba(99, 102, 241, 0.28)' : 'transparent',
                  color: authMode === 'register' ? '#e0e7ff' : '#94a3b8',
                }}
              >
                Register
              </button>
            </div>
          )}

          {authNotice && (
            <div
              style={{
                marginBottom: '16px',
                padding: '10px 14px',
                borderRadius: '10px',
                background: 'rgba(16, 185, 129, 0.14)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                color: '#6ee7b7',
                fontSize: '12px',
              }}
            >
              ✓ {authNotice}
            </div>
          )}

          {/* SIGN IN FORM */}
          {authMode === 'signin' && (
            <>
              <h2 style={{ margin: '0 0 6px', fontSize: '21px' }}>Sign in to your workspace</h2>
              <p className="muted" style={{ margin: '0 0 20px', fontSize: '13px' }}>
                Enter your registered email or mobile number to continue.
              </p>

              <form onSubmit={handleSignInSubmit} style={{ display: 'grid', gap: '14px' }}>
                <div>
                  <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>
                    Email or Mobile Number
                  </label>
                  <input
                    style={inputStyle}
                    value={loginIdentifier}
                    onChange={e => setLoginIdentifier(e.target.value)}
                    placeholder="founder@company.com or 9876543210"
                  />
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label className="muted" style={{ fontSize: '12px' }}>Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotIdentifier(loginIdentifier)
                        setLoginError('')
                        setAuthNotice('')
                        setAuthMode('forgot')
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: '#818cf8',
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    type="password"
                    style={inputStyle}
                    value={loginPassword}
                    onChange={e => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>

                {loginError && <div className="error" style={{ marginTop: 0 }}>{loginError}</div>}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="run-button"
                  style={{ width: '100%', justifyContent: 'center', marginTop: '4px' }}
                >
                  {authSubmitting ? 'Signing in…' : 'Sign In →'}
                </button>
              </form>
            </>
          )}

          {/* REGISTER FORM */}
          {authMode === 'register' && (
            <>
              <h2 style={{ margin: '0 0 6px', fontSize: '21px' }}>Create your account</h2>
              <p className="muted" style={{ margin: '0 0 18px', fontSize: '13px' }}>
                Set up your profile in SQLite to unlock your {selectedPlan} AI workspace.
              </p>

              <form onSubmit={handleRegisterSubmit} style={{ display: 'grid', gap: '12px' }}>
                <div>
                  <label className="muted" style={{ display: 'block', marginBottom: '5px', fontSize: '12px' }}>
                    Full Name
                  </label>
                  <input
                    style={inputStyle}
                    value={regFullName}
                    onChange={e => setRegFullName(e.target.value)}
                    placeholder="e.g., Sasan Reddy"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="muted" style={{ display: 'block', marginBottom: '5px', fontSize: '12px' }}>
                      Email Address
                    </label>
                    <input
                      type="email"
                      style={inputStyle}
                      value={regEmail}
                      onChange={e => setRegEmail(e.target.value)}
                      placeholder="name@company.com"
                    />
                  </div>
                  <div>
                    <label className="muted" style={{ display: 'block', marginBottom: '5px', fontSize: '12px' }}>
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      maxLength={10}
                      style={inputStyle}
                      value={regMobile}
                      onChange={e => setRegMobile(e.target.value.replace(/\D/g, ''))}
                      placeholder="9876543210"
                    />
                  </div>
                </div>

                <div>
                  <label className="muted" style={{ display: 'block', marginBottom: '5px', fontSize: '12px' }}>
                    Workspace / Company Name (Optional)
                  </label>
                  <input
                    style={inputStyle}
                    value={regCompany}
                    onChange={e => setRegCompany(e.target.value)}
                    placeholder="e.g., Aivorynth Labs"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="muted" style={{ display: 'block', marginBottom: '5px', fontSize: '12px' }}>
                      Create Password
                    </label>
                    <input
                      type="password"
                      style={inputStyle}
                      value={regPassword}
                      onChange={e => setRegPassword(e.target.value)}
                      placeholder="Min. 6 characters"
                    />
                  </div>
                  <div>
                    <label className="muted" style={{ display: 'block', marginBottom: '5px', fontSize: '12px' }}>
                      Re-enter Password
                    </label>
                    <input
                      type="password"
                      style={inputStyle}
                      value={regConfirmPassword}
                      onChange={e => setRegConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                    />
                  </div>
                </div>

                {loginError && <div className="error" style={{ marginTop: 0 }}>{loginError}</div>}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="run-button"
                  style={{ width: '100%', justifyContent: 'center', marginTop: '4px' }}
                >
                  {authSubmitting ? 'Creating account…' : 'Create Account & Launch →'}
                </button>
              </form>
            </>
          )}

          {/* FORGOT PASSWORD FORM */}
          {authMode === 'forgot' && (
            <>
              <h2 style={{ margin: '0 0 6px', fontSize: '21px' }}>Reset your password</h2>
              <p className="muted" style={{ margin: '0 0 18px', fontSize: '13px' }}>
                Enter your registered email or mobile number and choose a new password.
              </p>

              <form onSubmit={handleForgotPasswordSubmit} style={{ display: 'grid', gap: '12px' }}>
                <div>
                  <label className="muted" style={{ display: 'block', marginBottom: '5px', fontSize: '12px' }}>
                    Registered Email or Mobile Number
                  </label>
                  <input
                    style={inputStyle}
                    value={forgotIdentifier}
                    onChange={e => setForgotIdentifier(e.target.value)}
                    placeholder="founder@company.com or 9876543210"
                  />
                </div>

                <div>
                  <label className="muted" style={{ display: 'block', marginBottom: '5px', fontSize: '12px' }}>
                    New Password
                  </label>
                  <input
                    type="password"
                    style={inputStyle}
                    value={forgotNewPassword}
                    onChange={e => setForgotNewPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                  />
                </div>

                <div>
                  <label className="muted" style={{ display: 'block', marginBottom: '5px', fontSize: '12px' }}>
                    Re-enter New Password
                  </label>
                  <input
                    type="password"
                    style={inputStyle}
                    value={forgotConfirmPassword}
                    onChange={e => setForgotConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                  />
                </div>

                {loginError && <div className="error" style={{ marginTop: 0 }}>{loginError}</div>}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="run-button"
                  style={{ width: '100%', justifyContent: 'center', marginTop: '4px' }}
                >
                  {authSubmitting ? 'Updating password…' : 'Reset Password →'}
                </button>

                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    setLoginError('')
                    setAuthMode('signin')
                  }}
                >
                  ← Back to Sign In
                </button>
              </form>
            </>
          )}

          <div style={{ margin: '16px 0', textAlign: 'center', fontSize: '12px', color: '#64748b' }}>or</div>

          <button
            type="button"
            disabled={authSubmitting}
            onClick={handleDemoSignIn}
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: '10px',
              border: '1px solid rgba(148, 163, 184, 0.24)',
              background: 'rgba(30, 41, 59, 0.5)',
              color: '#e2e8f0',
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            Continue with Demo Account
          </button>

          <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'space-between' }}>
            <button type="button" className="text-button" onClick={() => setView('checkout')}>
              ← Back to payment
            </button>
            <button type="button" className="text-button" onClick={() => setView('landing')}>
              Homepage
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ==================================================
  // VIEW 4: AUTHENTICATED AI WORKSPACE (OVERVIEW, STUDIO, WORKFLOW, PROFILE)
  // ==================================================
  const displayUserName = user?.fullName || user?.name || 'My workspace'
  const avatarLetter = displayUserName.charAt(0).toUpperCase()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div
          className="brand"
          style={{ cursor: 'pointer' }}
          title="View public homepage"
          onClick={() => setView('landing')}
        >
          <span className="brand-mark">A</span>
          <span>AIVORYNTH</span>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <button
          className={`nav-item ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          ▦ <span>Overview</span>
        </button>
        <button
          className={`nav-item ${activeTab === 'studio' ? 'active' : ''}`}
          onClick={() => setActiveTab('studio')}
        >
          ✦ <span>Agent Studio</span>
        </button>
        <button
          className={`nav-item ${activeTab === 'workflow' ? 'active' : ''}`}
          onClick={() => setActiveTab('workflow')}
        >
          ⬡ <span>Workflow Studio</span>
        </button>
        <button className="nav-item" onClick={() => goToSection('objective')}>✧ <span>AI Workspace</span></button>
        <button className="nav-item" onClick={() => goToSection('agents')}>◈ <span>Agent team</span></button>
        <button className="nav-item" onClick={() => goToSection('history')}>◷ <span>Execution history</span></button>
        <button
          className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={openProfileTab}
        >
          ◉ <span>My Profile</span>
        </button>
        <button className="nav-item" onClick={() => setView('landing')}>⌂ <span>Homepage</span></button>

        <div className="sidebar-bottom" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '10px' }}>
          <div
            onClick={openProfileTab}
            title="Open My Profile"
            style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
          >
            {user?.photo ? (
              <img
                src={user.photo}
                alt={displayUserName}
                style={{ width: '34px', height: '34px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
              />
            ) : (
              <div className="profile-avatar">{avatarLetter}</div>
            )}
            <div style={{ overflow: 'hidden' }}>
              <strong style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {displayUserName}
              </strong>
              <small>{user?.plan || 'Starter'} plan · SQLite</small>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            style={{
              background: 'transparent',
              border: '1px solid rgba(148, 163, 184, 0.2)',
              color: '#94a3b8',
              borderRadius: '8px',
              padding: '6px 10px',
              fontSize: '12px',
              cursor: 'pointer',
            }}
          >
            Sign out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="muted">Workspace</span>
            <span className="slash">/</span>
            <strong>
              {activeTab === 'studio'
                ? 'Agent Studio'
                : activeTab === 'workflow'
                ? 'Workflow Studio'
                : activeTab === 'profile'
                ? 'My Profile'
                : 'Overview'}
            </strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={toggleExecutionMode}
              title="Click to switch between Demo Mode and Live Gemini API"
              style={{
                padding: '5px 11px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                border: demoMode
                  ? '1px solid rgba(251, 191, 36, 0.45)'
                  : '1px solid rgba(52, 211, 153, 0.55)',
                background: demoMode
                  ? 'rgba(245, 158, 11, 0.14)'
                  : 'rgba(16, 185, 129, 0.16)',
                color: demoMode ? '#fcd34d' : '#6ee7b7',
              }}
            >
              {demoMode ? '● Demo Mode' : `● Live Gemini (${primaryModel})`}
            </button>
            <div className="status">
              <span className={`status-dot ${apiStatus === 'Connected' ? 'green' : ''}`}></span> API {apiStatus}
            </div>
          </div>
        </header>

        {/* TAB: VISUAL WORKFLOW STUDIO */}
        {activeTab === 'workflow' && (
          <WorkflowStudio
            agents={agents}
            apiBase={API}
            onTaskCompleted={loadTasks}
          />
        )}

        {/* TAB: PROFILE PAGE */}
        {activeTab === 'profile' && (
          <>
            <section className="welcome">
              <div className="eyebrow">SQLITE ACCOUNT & SUBSCRIPTION SETTINGS</div>
              <h1>Manage your <span>workspace profile.</span></h1>
              <p>View or update your profile photo, personal contact details, and active Aivorynth subscription tier.</p>
            </section>

            <section className="composer-panel">
              <div className="panel-heading">
                <div><span className="sparkle">◉</span><strong>Personal & Account Details</strong></div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span className="tag">{(user?.plan || 'Starter').toUpperCase()} PLAN</span>
                  {!isEditingProfile && (
                    <button
                      type="button"
                      className="run-button"
                      style={{ padding: '6px 14px', fontSize: '12px' }}
                      onClick={() => {
                        setProfileSuccess('')
                        setProfileError('')
                        setIsEditingProfile(true)
                      }}
                    >
                      ✎ Edit Details
                    </button>
                  )}
                </div>
              </div>

              <form onSubmit={handleSaveProfile} style={{ display: 'grid', gap: '18px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '18px',
                    flexWrap: 'wrap',
                    padding: '16px',
                    borderRadius: '14px',
                    background: 'rgba(15, 23, 42, 0.55)',
                    border: '1px solid rgba(148, 163, 184, 0.14)',
                  }}
                >
                  {profilePhoto ? (
                    <img
                      src={profilePhoto}
                      alt={profileFullName}
                      style={{
                        width: '74px',
                        height: '74px',
                        borderRadius: '50%',
                        objectFit: 'cover',
                        border: '2px solid rgba(129, 140, 248, 0.7)',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '74px',
                        height: '74px',
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '28px',
                        fontWeight: 700,
                      }}
                    >
                      {(profileFullName || displayUserName).charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div style={{ flex: 1, minWidth: '200px' }}>
                    <div style={{ fontWeight: 600, fontSize: '16px' }}>{profileFullName || displayUserName}</div>
                    <div className="muted" style={{ fontSize: '13px', marginTop: '2px' }}>
                      {profileEmail || user?.email} · {user?.plan || 'Starter'} Tier
                    </div>

                    {isEditingProfile && (
                      <div style={{ display: 'flex', gap: '10px', marginTop: '10px', flexWrap: 'wrap' }}>
                        <label
                          style={{
                            padding: '6px 12px',
                            borderRadius: '8px',
                            background: 'rgba(99, 102, 241, 0.22)',
                            border: '1px solid rgba(129, 140, 248, 0.55)',
                            color: '#e0e7ff',
                            fontSize: '12px',
                            cursor: 'pointer',
                          }}
                        >
                          Upload Profile Photo
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handlePhotoUpload}
                            style={{ display: 'none' }}
                          />
                        </label>
                        {profilePhoto && (
                          <button
                            type="button"
                            onClick={() => setProfilePhoto('')}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '8px',
                              background: 'transparent',
                              border: '1px solid rgba(248, 113, 113, 0.35)',
                              color: '#fca5a5',
                              fontSize: '12px',
                              cursor: 'pointer',
                            }}
                          >
                            Remove Photo
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div>
                    <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>
                      Full Name
                    </label>
                    {isEditingProfile ? (
                      <input
                        style={inputStyle}
                        value={profileFullName}
                        onChange={e => setProfileFullName(e.target.value)}
                        placeholder="Enter full name"
                      />
                    ) : (
                      <div style={readOnlyFieldStyle}>{user?.fullName || user?.name || '—'}</div>
                    )}
                  </div>

                  <div>
                    <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>
                      Email Address
                    </label>
                    {isEditingProfile ? (
                      <input
                        type="email"
                        style={inputStyle}
                        value={profileEmail}
                        onChange={e => setProfileEmail(e.target.value)}
                        placeholder="name@company.com"
                      />
                    ) : (
                      <div style={readOnlyFieldStyle}>{user?.email || '—'}</div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div>
                    <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>
                      Mobile Number
                    </label>
                    {isEditingProfile ? (
                      <input
                        type="tel"
                        maxLength={10}
                        style={inputStyle}
                        value={profileMobile}
                        onChange={e => setProfileMobile(e.target.value.replace(/\D/g, ''))}
                        placeholder="10-digit mobile number"
                      />
                    ) : (
                      <div style={readOnlyFieldStyle}>
                        {user?.mobile ? `+91 ${user.mobile}` : 'Not added'}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>
                      Workspace / Company
                    </label>
                    {isEditingProfile ? (
                      <input
                        style={inputStyle}
                        value={profileCompany}
                        onChange={e => setProfileCompany(e.target.value)}
                        placeholder="Company or team name"
                      />
                    ) : (
                      <div style={readOnlyFieldStyle}>{user?.company || 'My Workspace'}</div>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    padding: '16px',
                    borderRadius: '14px',
                    background: 'rgba(15, 23, 42, 0.55)',
                    border: '1px solid rgba(148, 163, 184, 0.14)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px',
                  }}
                >
                  <div>
                    <div className="muted" style={{ fontSize: '12px', marginBottom: '4px' }}>Selected Plan & Billing</div>
                    <div style={{ fontSize: '15px', fontWeight: 600 }}>
                      Aivorynth {user?.plan || 'Starter'} Plan{' '}
                      <span style={{ color: '#818cf8', marginLeft: '6px' }}>
                        ({(PRICING_PLANS.find(p => p.name === (user?.plan || 'Starter')) || PRICING_PLANS[0]).price} / month)
                      </span>
                    </div>
                    <div className="muted" style={{ fontSize: '12px', marginTop: '2px' }}>
                      Payment method: {user?.paymentMethod || 'Free Trial'}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPlan(user?.plan || 'Pro')
                      setPaymentError('')
                      setView('checkout')
                    }}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '10px',
                      border: '1px solid rgba(129, 140, 248, 0.55)',
                      background: 'rgba(99, 102, 241, 0.16)',
                      color: '#c7d2fe',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Change / Upgrade Plan →
                  </button>
                </div>

                {profileError && <div className="error" style={{ marginTop: 0 }}>{profileError}</div>}
                {profileSuccess && (
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: '10px',
                      background: 'rgba(16, 185, 129, 0.14)',
                      border: '1px solid rgba(16, 185, 129, 0.35)',
                      color: '#6ee7b7',
                      fontSize: '13px',
                    }}
                  >
                    ✓ {profileSuccess}
                  </div>
                )}

                {isEditingProfile && (
                  <div className="composer-footer">
                    <span className="muted">Changes save directly to your SQLite database.</span>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button
                        type="button"
                        onClick={() => syncProfileForm(user)}
                        style={{
                          padding: '10px 16px',
                          borderRadius: '10px',
                          border: '1px solid rgba(148, 163, 184, 0.25)',
                          background: 'transparent',
                          color: '#cbd5e1',
                          fontSize: '13px',
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                      <button type="submit" disabled={profileSaving} className="run-button">
                        {profileSaving ? 'Saving…' : '✓ Save Details'}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            </section>
          </>
        )}

        {/* TAB: AGENT STUDIO */}
        {activeTab === 'studio' && (
          <>
            <section className="welcome">
              <div className="eyebrow">CUSTOM AGENT BUILDER & EDITOR</div>
              <h1>Design your <span>specialist team.</span></h1>
              <p>Create domain-specific AI agents or edit existing agent instructions, roles, and models directly in SQLite.</p>
            </section>

            <section id="agent-studio-form" className="composer-panel">
              <div className="panel-heading">
                <div>
                  <span className="sparkle">{editingAgentId ? '✎' : '✦'}</span>
                  <strong>{editingAgentId ? `Editing: ${agentName || 'Agent'}` : 'Create a new AI agent'}</strong>
                </div>
                <span className="tag">{editingAgentId ? 'EDITING AGENT' : 'PERSISTENT AGENT'}</span>
              </div>

              <form onSubmit={handleSaveAgent} style={{ display: 'grid', gap: '14px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>Agent Name</label>
                    <input
                      style={inputStyle}
                      value={agentName}
                      onChange={e => setAgentName(e.target.value)}
                      placeholder="e.g., SEO & Growth Analyst"
                    />
                  </div>
                  <div>
                    <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>Specialty / Role</label>
                    <input
                      style={inputStyle}
                      value={agentRole}
                      onChange={e => setAgentRole(e.target.value)}
                      placeholder="e.g., Search & conversion optimization"
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>Preferred Model</label>
                    <select style={inputStyle} value={agentModel} onChange={e => setAgentModel(e.target.value)}>
                      <option value="gemini-3.8-flash">gemini-3.8-flash (Recommended)</option>
                      <option value="gemini-2.5-flash">gemini-2.5-flash (Fast Backup)</option>
                      <option value="gemini-3.8-pro">gemini-3.8-pro (Deep Reasoning)</option>
                    </select>
                  </div>
                  <div>
                    <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>Badge Accent</label>
                    <select style={inputStyle} value={agentColor} onChange={e => setAgentColor(e.target.value)}>
                      <option value="violet">Violet</option>
                      <option value="blue">Blue</option>
                      <option value="orange">Orange</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>System Instructions</label>
                  <textarea
                    value={agentInstructions}
                    onChange={e => setAgentInstructions(e.target.value)}
                    placeholder="Define how this agent thinks, what frameworks it uses, and what output format it should produce..."
                  />
                </div>

                <div className="composer-footer">
                  <span className="muted">
                    {editingAgentId
                      ? 'Saving updates this agent immediately across Overview and Workflow Studio.'
                      : 'Saved agents automatically appear in your workflow pipeline.'}
                  </span>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    {editingAgentId && (
                      <button
                        type="button"
                        onClick={cancelEditingAgent}
                        style={{
                          padding: '10px 16px',
                          borderRadius: '10px',
                          border: '1px solid rgba(148, 163, 184, 0.25)',
                          background: 'transparent',
                          color: '#cbd5e1',
                          fontSize: '13px',
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                    )}
                    <button type="submit" className="run-button" disabled={agentSaving}>
                      {agentSaving
                        ? 'Saving agent…'
                        : editingAgentId
                        ? '✓ Update Agent'
                        : '+ Save Agent'}
                    </button>
                  </div>
                </div>
              </form>

              {agentError && <div className="error">{agentError}</div>}
              {agentSuccess && (
                <div style={{ marginTop: '12px', padding: '10px 14px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.35)', color: '#6ee7b7', fontSize: '13px' }}>
                  ✓ {agentSuccess}
                </div>
              )}
            </section>

            <section className="section">
              <div className="section-title">
                <div>
                  <h2>Configured agents</h2>
                  <p>Click Edit on any core or custom agent to refine its instructions or model.</p>
                </div>
                <span className="muted">{agents.length} TOTAL AGENTS</span>
              </div>
              <div className="agent-grid">
                {agents.map(agent => (
                  <Agent
                    key={agent.id}
                    icon={ICONS[agent.color] || '✦'}
                    name={agent.name}
                    role={agent.role}
                    model={agent.model}
                    detail={agent.instructions}
                    color={agent.color}
                    isDefault={agent.is_default === 1}
                    onEdit={() => startEditingAgent(agent)}
                    onDelete={() => handleDeleteAgent(agent.id)}
                  />
                ))}
              </div>
            </section>
          </>
        )}

        {/* TAB: OVERVIEW */}
        {activeTab === 'overview' && (
          <>
            <section className="welcome">
              <div className="eyebrow">AUTONOMOUS INTELLIGENCE WORKSPACE</div>
              <h1>Turn objectives into <span>outcomes.</span></h1>
              <p>Give your AI team a goal. Aivorynth will coordinate specialist agents to build a useful first deliverable.</p>
            </section>

            <section className="composer-panel">
              <div className="panel-heading">
                <div><span className="sparkle">✧</span><strong>What would you like to accomplish?</strong></div>
                <span className="tag">{selectedAgentIds.length} AGENTS SELECTED</span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                {agents.map(agent => {
                  const active = selectedAgentIds.includes(agent.id)
                  return (
                    <button
                      type="button"
                      key={agent.id}
                      onClick={() => toggleAgentSelection(agent.id)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '999px',
                        fontSize: '12px',
                        cursor: 'pointer',
                        border: active ? '1px solid rgba(99, 102, 241, 0.7)' : '1px solid rgba(148, 163, 184, 0.2)',
                        background: active ? 'rgba(99, 102, 241, 0.18)' : 'rgba(15, 23, 42, 0.5)',
                        color: active ? '#e0e7ff' : '#94a3b8',
                      }}
                    >
                      {active ? '✓ ' : '+ '}{agent.name}
                    </button>
                  )
                })}
              </div>

              <form onSubmit={submitTask}>
                <textarea
                  id="objective"
                  value={objective}
                  disabled={loading}
                  onChange={e => setObjective(e.target.value)}
                  placeholder="Example: Create a launch marketing plan for a new healthcare appointment app. Include target audience, competitor research questions, campaign strategy and a 2-week content calendar."
                />
                <div className="composer-footer">
                  <span className="muted">Toggle agents above or tune their prompts in Agent Studio.</span>
                  <button type="submit" className="run-button" disabled={loading}>
                    {loading ? 'Agents working…' : 'Run workflow  →'}
                  </button>
                </div>
              </form>

              {/* LIVE STEP-BY-STEP PROGRESS BAR */}
              {overviewProgress.length > 0 && (
                <div
                  style={{
                    marginTop: '16px',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    background: 'rgba(15, 23, 42, 0.72)',
                    border: '1px solid rgba(148, 163, 184, 0.18)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <span style={{ fontSize: '11px', letterSpacing: '0.08em', color: '#94a3b8', fontWeight: 700, marginRight: '4px' }}>
                    LIVE PROGRESS:
                  </span>
                  {overviewProgress.map((step, idx) => {
                    const isRun = step.status === 'running'
                    const isDone = step.status === 'done'
                    const isErr = step.status === 'error'
                    return (
                      <span
                        key={`${step.id}-${idx}`}
                        style={{
                          padding: '5px 11px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          fontWeight: 600,
                          border: isRun
                            ? '1px solid rgba(251, 191, 36, 0.6)'
                            : isDone
                            ? '1px solid rgba(52, 211, 153, 0.5)'
                            : isErr
                            ? '1px solid rgba(248, 113, 113, 0.5)'
                            : '1px solid rgba(148, 163, 184, 0.2)',
                          background: isRun
                            ? 'rgba(245, 158, 11, 0.16)'
                            : isDone
                            ? 'rgba(16, 185, 129, 0.15)'
                            : isErr
                            ? 'rgba(239, 68, 68, 0.15)'
                            : 'rgba(15, 23, 42, 0.5)',
                          color: isRun
                            ? '#fcd34d'
                            : isDone
                            ? '#6ee7b7'
                            : isErr
                            ? '#fca5a5'
                            : '#94a3b8',
                        }}
                      >
                        {isRun ? '⟳ ' : isDone ? '✓ ' : isErr ? '✕ ' : `${idx + 1}. `}
                        {step.name}
                        {isRun ? ' (Working…)' : isDone ? ' (Done)' : ''}
                      </span>
                    )
                  })}
                </div>
              )}

              {error && <div className="error">{error}</div>}
            </section>

            {activeTask && (
              <section className="result-panel">
                <div className="result-title" style={{ flexWrap: 'wrap', gap: '8px' }}>
                  <div><span className="success-icon">✓</span><strong>Workflow completed</strong></div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => downloadMarkdown(activeTask)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '8px',
                        border: '1px solid rgba(148, 163, 184, 0.25)',
                        background: 'rgba(15, 23, 42, 0.7)',
                        color: '#e2e8f0',
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      ↓ Markdown (.md)
                    </button>
                    <button
                      type="button"
                      onClick={() => exportReportPdf(activeTask)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '8px',
                        border: '1px solid rgba(129, 140, 248, 0.5)',
                        background: 'rgba(99, 102, 241, 0.2)',
                        color: '#e0e7ff',
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      ⎙ Export PDF
                    </button>
                    <span className="tag">TASK {activeTask.id.slice(0, 8)}</span>
                  </div>
                </div>
                <pre>{activeTask.result}</pre>
              </section>
            )}

            <section id="agents" className="section">
              <div className="section-title">
                <div><h2>Your agent team</h2><p>Specialists collaborate in sequence on each objective.</p></div>
                <button className="text-button" onClick={() => setActiveTab('studio')}>+ New Agent</button>
              </div>
              <div className="agent-grid">
                {agents.map(agent => (
                  <Agent
                    key={agent.id}
                    icon={ICONS[agent.color] || '✦'}
                    name={agent.name}
                    role={agent.role}
                    model={agent.model}
                    detail={agent.instructions}
                    color={agent.color}
                    isDefault={agent.is_default === 1}
                    onEdit={() => startEditingAgent(agent)}
                  />
                ))}
              </div>
            </section>

            <section id="history" className="section">
              <div className="section-title"><div><h2>Recent executions</h2><p>Your latest workflow runs appear here.</p></div><button className="text-button" onClick={loadTasks}>↻ Refresh</button></div>
              <div className="history-list">
                {tasks.length === 0 ? <div className="empty">No executions yet. Submit your first objective above.</div> :
                  tasks.map(task => <button className="history-row" key={task.id} onClick={() => setActiveTask(task)}>
                    <span className="history-icon">✧</span><span className="history-copy"><strong>{task.objective}</strong><small>{new Date(task.created_at).toLocaleString()}</small></span>
                    <span className={`task-status ${task.status}`}>{task.status}</span><span className="chevron">›</span>
                  </button>)}
              </div>
            </section>
          </>
        )}

        <footer> AIVORYNTH <span>·</span> BUILD INTELLIGENTLY, EXECUTE RESPONSIBLY</footer>
      </main>
    </div>
  )
}

function Agent({ icon, name, role, model, detail, color, isDefault, onEdit, onDelete }) {
  return (
    <article className="agent-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
        <div className={`agent-icon ${color}`}>{icon}</div>
        <div style={{ display: 'flex', gap: '6px' }}>
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              style={{
                background: 'transparent',
                border: '1px solid rgba(129, 140, 248, 0.4)',
                color: '#c7d2fe',
                borderRadius: '6px',
                padding: '2px 8px',
                fontSize: '11px',
                cursor: 'pointer',
              }}
            >
              ✎ Edit
            </button>
          )}
          {!isDefault && onDelete && (
            <button
              type="button"
              onClick={onDelete}
              style={{
                background: 'transparent',
                border: '1px solid rgba(248, 113, 113, 0.35)',
                color: '#fca5a5',
                borderRadius: '6px',
                padding: '2px 8px',
                fontSize: '11px',
                cursor: 'pointer',
              }}
            >
              Delete
            </button>
          )}
        </div>
      </div>
      <div className="agent-name">{name}</div>
      <div className="agent-role">{role}</div>
      <p>{detail}</p>
      <div className="agent-ready">
        <span></span> {isDefault ? 'Core Agent' : 'Custom Agent'} · {model || 'gemini-3.8-flash'}
      </div>
    </article>
  )
}
