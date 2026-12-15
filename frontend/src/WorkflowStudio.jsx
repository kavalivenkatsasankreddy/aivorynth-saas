import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  Handle,
  Position,
  MarkerType,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { downloadMarkdown, exportReportPdf } from './exportReport'
import { streamWorkflow } from './streamWorkflow'

const COLOR_MAP = {
  violet: '#818cf8',
  blue: '#38bdf8',
  orange: '#fb923c',
  trigger: '#34d399',
  output: '#a78bfa',
}

function TriggerNode({ data }) {
  return (
    <div
      style={{
        padding: '12px 16px',
        borderRadius: '14px',
        background: 'rgba(6, 78, 59, 0.92)',
        border: '1px solid rgba(52, 211, 153, 0.7)',
        color: '#ecfdf5',
        minWidth: '185px',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
      }}
    >
      <div style={{ fontSize: '10px', letterSpacing: '0.08em', color: '#6ee7b7', fontWeight: 700 }}>
        START TRIGGER
      </div>
      <div style={{ fontSize: '14px', fontWeight: 700, marginTop: '3px' }}>
        {data.label}
      </div>
      <div style={{ fontSize: '11px', color: '#a7f3d0', marginTop: '2px' }}>
        Passes objective into pipeline
      </div>
      <Handle
        type="source"
        position={Position.Right}
        style={{ background: '#34d399', width: '10px', height: '10px' }}
      />
    </div>
  )
}

function AgentFlowNode({ data }) {
  const accent = COLOR_MAP[data.color] || COLOR_MAP.violet
  const isRunning = data.runStatus === 'running'
  const isDone = data.runStatus === 'done'

  const borderColor = isRunning
    ? '#fbbf24'
    : isDone
    ? '#34d399'
    : accent

  const glow = isRunning
    ? '0 0 0 3px rgba(251, 191, 36, 0.28), 0 10px 26px rgba(0, 0, 0, 0.45)'
    : isDone
    ? '0 0 0 2px rgba(52, 211, 153, 0.25), 0 8px 24px rgba(0, 0, 0, 0.38)'
    : '0 8px 24px rgba(0, 0, 0, 0.38)'

  return (
    <div
      style={{
        padding: '12px 16px',
        borderRadius: '14px',
        background: 'rgba(15, 23, 42, 0.95)',
        border: `1.5px solid ${borderColor}`,
        color: '#f8fafc',
        minWidth: '205px',
        boxShadow: glow,
        transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
      }}
    >
      <Handle
        type="target"
        position={Position.Left}
        style={{ background: borderColor, width: '10px', height: '10px' }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <span
          style={{
            fontSize: '10px',
            letterSpacing: '0.08em',
            color: isRunning ? '#fcd34d' : isDone ? '#6ee7b7' : accent,
            fontWeight: 700,
          }}
        >
          {isRunning
            ? '● RUNNING…'
            : isDone
            ? '✓ COMPLETED'
            : data.isDefault
            ? 'CORE AGENT'
            : 'CUSTOM AGENT'}
        </span>
        {data.onRemove && (
          <button
            type="button"
            onClick={() => data.onRemove(data.nodeId)}
            title="Remove node from canvas"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              fontSize: '12px',
              padding: '0 4px',
            }}
          >
            ✕
          </button>
        )}
      </div>
      <div style={{ fontSize: '14px', fontWeight: 700, marginTop: '4px' }}>{data.label}</div>
      <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>{data.role}</div>
      <div style={{ fontSize: '10px', color: '#64748b', marginTop: '6px' }}>
        Model: {data.model}
      </div>
      <Handle
        type="source"
        position={Position.Right}
        style={{ background: borderColor, width: '10px', height: '10px' }}
      />
    </div>
  )
}

function OutputNode({ data }) {
  return (
    <div
      style={{
        padding: '12px 16px',
        borderRadius: '14px',
        background: 'rgba(49, 46, 129, 0.92)',
        border: '1px solid rgba(167, 139, 250, 0.75)',
        color: '#f5f3ff',
        minWidth: '185px',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
      }}
    >
      <Handle
        type="target"
        position={Position.Left}
        style={{ background: '#a78bfa', width: '10px', height: '10px' }}
      />
      <div style={{ fontSize: '10px', letterSpacing: '0.08em', color: '#c4b5fd', fontWeight: 700 }}>
        DELIVERABLE
      </div>
      <div style={{ fontSize: '14px', fontWeight: 700, marginTop: '3px' }}>
        {data.label}
      </div>
      <div style={{ fontSize: '11px', color: '#ddd6fe', marginTop: '2px' }}>
        Compiles & saves to SQLite
      </div>
    </div>
  )
}

const nodeTypes = {
  triggerNode: TriggerNode,
  agentNode: AgentFlowNode,
  outputNode: OutputNode,
}

function buildDefaultGraph(agents, onRemoveNode) {
  const initialNodes = [
    {
      id: 'node-start',
      type: 'triggerNode',
      position: { x: 40, y: 170 },
      data: { label: 'Objective Input' },
    },
  ]

  const initialEdges = []
  let prevId = 'node-start'

  agents.forEach((agent, idx) => {
    const nodeId = `node-agent-${agent.id}`
    initialNodes.push({
      id: nodeId,
      type: 'agentNode',
      position: { x: 290 + idx * 255, y: 155 + (idx % 2 === 0 ? -25 : 35) },
      data: {
        nodeId,
        agentId: agent.id,
        label: agent.name,
        role: agent.role,
        model: agent.model,
        color: agent.color,
        isDefault: agent.is_default === 1,
        runStatus: 'idle',
        onRemove: onRemoveNode,
      },
    })

    initialEdges.push({
      id: `edge-${prevId}-${nodeId}`,
      source: prevId,
      target: nodeId,
      animated: true,
      markerEnd: { type: MarkerType.ArrowClosed, color: '#818cf8' },
      style: { stroke: '#818cf8', strokeWidth: 2 },
    })

    prevId = nodeId
  })

  initialNodes.push({
    id: 'node-end',
    type: 'outputNode',
    position: { x: 290 + agents.length * 255, y: 170 },
    data: { label: 'Final AI Report' },
  })

  initialEdges.push({
    id: `edge-${prevId}-node-end`,
    source: prevId,
    target: 'node-end',
    animated: true,
    markerEnd: { type: MarkerType.ArrowClosed, color: '#a78bfa' },
    style: { stroke: '#a78bfa', strokeWidth: 2 },
  })

  return { initialNodes, initialEdges }
}

export default function WorkflowStudio({ agents, apiBase, onTaskCompleted }) {
  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])
  const [reactFlowInstance, setReactFlowInstance] = useState(null)
  const initializedRef = useRef(false)

  // SQLite-backed saved workflows
  const [workflowName, setWorkflowName] = useState('')
  const [savedWorkflows, setSavedWorkflows] = useState([])
  const [savingGraph, setSavingGraph] = useState(false)
  const [studioNotice, setStudioNotice] = useState('')

  // Direct execution & live step progress
  const [flowObjective, setFlowObjective] = useState('')
  const [runningFlow, setRunningFlow] = useState(false)
  const [progressSteps, setProgressSteps] = useState([])
  const [flowError, setFlowError] = useState('')
  const [flowResult, setFlowResult] = useState(null)

  const removeNodeFromCanvas = useCallback(
    nodeId => {
      setNodes(nds => nds.filter(n => n.id !== nodeId))
      setEdges(eds => eds.filter(e => e.source !== nodeId && e.target !== nodeId))
    },
    [setNodes, setEdges]
  )

  const loadSavedWorkflows = useCallback(async () => {
    try {
      const response = await fetch(`${apiBase}/api/workflows`)
      if (!response.ok) return
      setSavedWorkflows(await response.json())
    } catch {
      // Ignore offline errors
    }
  }, [apiBase])

  const resetToDefaultPipeline = useCallback(() => {
    if (!agents || agents.length === 0) return
    const { initialNodes, initialEdges } = buildDefaultGraph(agents, removeNodeFromCanvas)
    setNodes(initialNodes)
    setEdges(initialEdges)
    setStudioNotice('Reset canvas to sequential agent pipeline.')
  }, [agents, removeNodeFromCanvas, setNodes, setEdges])

  useEffect(() => {
    loadSavedWorkflows()
  }, [loadSavedWorkflows])

  useEffect(() => {
    if (!agents || agents.length === 0) return

    if (!initializedRef.current) {
      initializedRef.current = true
      const { initialNodes, initialEdges } = buildDefaultGraph(agents, removeNodeFromCanvas)
      setNodes(initialNodes)
      setEdges(initialEdges)
      return
    }

    // Keep existing nodes synced when an agent is edited in Agent Studio
    const agentById = new Map(agents.map(a => [a.id, a]))
    setNodes(nds =>
      nds.map(n => {
        if (n.type !== 'agentNode' || !n.data?.agentId) return n
        const fresh = agentById.get(n.data.agentId)
        if (!fresh) return n
        return {
          ...n,
          data: {
            ...n.data,
            label: fresh.name,
            role: fresh.role,
            model: fresh.model,
            color: fresh.color,
          },
        }
      })
    )
  }, [agents, removeNodeFromCanvas, setNodes, setEdges])

  const onConnect = useCallback(
    params => {
      setEdges(eds =>
        addEdge(
          {
            ...params,
            animated: true,
            markerEnd: { type: MarkerType.ArrowClosed, color: '#818cf8' },
            style: { stroke: '#818cf8', strokeWidth: 2 },
          },
          eds
        )
      )
    },
    [setEdges]
  )

  function addAgentNodeAtPosition(agent, position) {
    const nodeId = `node-agent-${agent.id}-${Date.now().toString(36).slice(-4)}`
    const newNode = {
      id: nodeId,
      type: 'agentNode',
      position,
      data: {
        nodeId,
        agentId: agent.id,
        label: agent.name,
        role: agent.role,
        model: agent.model,
        color: agent.color,
        isDefault: agent.is_default === 1,
        runStatus: 'idle',
        onRemove: removeNodeFromCanvas,
      },
    }
    setNodes(nds => [...nds, newNode])
  }

  function handleQuickAddAgent(agent) {
    const offset = nodes.length * 28
    addAgentNodeAtPosition(agent, { x: 260 + (offset % 240), y: 90 + (offset % 180) })
    setStudioNotice(`Added "${agent.name}" node. Connect its left and right handles to wire it into the flow.`)
  }

  function onDragStart(event, agent) {
    event.dataTransfer.setData('application/aivorynth-agent', JSON.stringify(agent))
    event.dataTransfer.effectAllowed = 'move'
  }

  function onDragOver(event) {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }

  function onDrop(event) {
    event.preventDefault()
    const raw = event.dataTransfer.getData('application/aivorynth-agent')
    if (!raw || !reactFlowInstance) return

    try {
      const agent = JSON.parse(raw)
      const position = reactFlowInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      })
      addAgentNodeAtPosition(agent, position)
    } catch {
      // Ignore invalid drag payloads
    }
  }

  const connectedPipeline = useMemo(() => {
    const nodeMap = new Map(nodes.map(n => [n.id, n]))
    const visited = new Set(['node-start'])
    const orderedAgents = []
    let currentId = 'node-start'

    while (currentId) {
      const outgoing = edges.find(e => e.source === currentId && !visited.has(e.target))
      if (!outgoing) break
      visited.add(outgoing.target)
      const targetNode = nodeMap.get(outgoing.target)
      if (!targetNode) break
      if (targetNode.type === 'agentNode' && targetNode.data?.agentId) {
        orderedAgents.push({
          nodeId: targetNode.id,
          id: targetNode.data.agentId,
          name: targetNode.data.label,
        })
      }
      currentId = outgoing.target
    }

    return orderedAgents
  }, [nodes, edges])

  function updateNodeRunStatuses(statusByAgentId) {
    setNodes(nds =>
      nds.map(n => {
        if (n.type !== 'agentNode' || !n.data?.agentId) return n
        return {
          ...n,
          data: {
            ...n.data,
            runStatus: statusByAgentId[n.data.agentId] || 'idle',
          },
        }
      })
    )
  }

  async function handleSaveWorkflow(event) {
    event.preventDefault()
    const title = workflowName.trim()
    if (title.length < 2) {
      setFlowError('Enter a name before saving this visual workflow.')
      return
    }
    setFlowError('')
    setSavingGraph(true)

    try {
      const serializableNodes = nodes.map(({ id, type, position, data }) => ({
        id,
        type,
        position,
        data: { ...data, runStatus: 'idle', onRemove: undefined },
      }))

      const response = await fetch(`${apiBase}/api/workflows`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: title,
          nodes: serializableNodes,
          edges,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not save workflow')

      setWorkflowName('')
      setStudioNotice(`Saved "${data.name}" to SQLite database.`)
      await loadSavedWorkflows()
    } catch (err) {
      setFlowError(err.message)
    } finally {
      setSavingGraph(false)
    }
  }

  function handleLoadWorkflow(wf) {
    const restoredNodes = wf.nodes.map(n => ({
      ...n,
      data:
        n.type === 'agentNode'
          ? { ...n.data, runStatus: 'idle', onRemove: removeNodeFromCanvas }
          : n.data,
    }))
    setNodes(restoredNodes)
    setEdges(wf.edges)
    setStudioNotice(`Loaded pipeline "${wf.name}" from SQLite.`)
  }

  async function handleDeleteSavedWorkflow(wfId, wfName) {
    try {
      const response = await fetch(`${apiBase}/api/workflows/${wfId}`, { method: 'DELETE' })
      if (!response.ok) return
      setStudioNotice(`Removed saved workflow "${wfName}".`)
      await loadSavedWorkflows()
    } catch {
      // Ignore network error
    }
  }

  async function handleRunVisualPipeline(event) {
    event.preventDefault()
    setFlowError('')
    setFlowResult(null)

    if (connectedPipeline.length === 0) {
      setFlowError('Connect at least one Agent node starting from "Objective Input" before running.')
      return
    }
    if (flowObjective.trim().length < 8) {
      setFlowError('Enter an objective with at least 8 characters to run this pipeline.')
      return
    }

    setRunningFlow(true)
    setProgressSteps(
      connectedPipeline.map(item => ({
        id: item.id,
        name: item.name,
        status: 'pending',
      }))
    )
    updateNodeRunStatuses({})

    try {
      const completed = await streamWorkflow({
        apiBase,
        objective: flowObjective,
        agentIds: connectedPipeline.map(a => a.id),
        onEvent: evt => {
          if (evt.type === 'agent_start' && evt.agent) {
            setProgressSteps(prev => {
              const next = prev.map(step =>
                step.id === evt.agent.id ? { ...step, status: 'running' } : step
              )
              const map = Object.fromEntries(next.map(s => [s.id, s.status]))
              updateNodeRunStatuses(map)
              return next
            })
          } else if (evt.type === 'agent_done' && evt.agent) {
            setProgressSteps(prev => {
              const next = prev.map(step =>
                step.id === evt.agent.id ? { ...step, status: 'done' } : step
              )
              const map = Object.fromEntries(next.map(s => [s.id, s.status]))
              updateNodeRunStatuses(map)
              return next
            })
          }
        },
      })

      setFlowResult(completed)
      setFlowObjective('')
      if (onTaskCompleted) await onTaskCompleted()
    } catch (err) {
      setProgressSteps(prev =>
        prev.map(step => (step.status === 'running' ? { ...step, status: 'error' } : step))
      )
      setFlowError(`${err.message}. Check that the FastAPI backend is running.`)
    } finally {
      setRunningFlow(false)
    }
  }

  return (
    <>
      <section className="welcome">
        <div className="eyebrow">VISUAL WORKFLOW STUDIO · LIVE NODE ORCHESTRATION</div>
        <h1>Wire your <span>agent pipeline.</span></h1>
        <p>
          Drag or click agents to place nodes on the canvas, connect handles to set execution order, save graphs to SQLite, and watch nodes light up live as they run.
        </p>
      </section>

      <section className="composer-panel">
        <div className="panel-heading">
          <div>
            <span className="sparkle">⬡</span>
            <strong>Agent Node Palette</strong>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span className="tag">{connectedPipeline.length} CONNECTED IN PATH</span>
            <button type="button" className="text-button" onClick={resetToDefaultPipeline}>
              ↻ Reset Default
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
          {agents.map(agent => (
            <button
              key={agent.id}
              type="button"
              draggable
              onDragStart={e => onDragStart(e, agent)}
              onClick={() => handleQuickAddAgent(agent)}
              title="Drag onto canvas or click to add node"
              style={{
                padding: '7px 13px',
                borderRadius: '10px',
                fontSize: '12px',
                cursor: 'grab',
                border: '1px solid rgba(129, 140, 248, 0.45)',
                background: 'rgba(30, 41, 59, 0.75)',
                color: '#e0e7ff',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span>+</span>
              <strong>{agent.name}</strong>
            </button>
          ))}
        </div>

        <div
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            background: 'rgba(15, 23, 42, 0.7)',
            border: '1px solid rgba(148, 163, 184, 0.16)',
            fontSize: '12px',
            color: '#cbd5e1',
            marginBottom: '14px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <span style={{ color: '#94a3b8', fontWeight: 600 }}>Active Execution Path:</span>
          <span style={{ color: '#6ee7b7', fontWeight: 600 }}>Objective</span>
          {connectedPipeline.length === 0 ? (
            <span style={{ color: '#fca5a5' }}>→ (No agents wired yet — drag a wire from Objective Input)</span>
          ) : (
            connectedPipeline.map((item, idx) => (
              <span key={`${item.id}-${idx}`}>
                <span style={{ color: '#64748b', margin: '0 4px' }}>→</span>
                <strong style={{ color: '#c7d2fe' }}>
                  {idx + 1}. {item.name}
                </strong>
              </span>
            ))
          )}
          <span style={{ color: '#64748b', margin: '0 4px' }}>→</span>
          <span style={{ color: '#c4b5fd', fontWeight: 600 }}>Final Report</span>
        </div>

        <div
          style={{
            height: '460px',
            width: '100%',
            borderRadius: '14px',
            overflow: 'hidden',
            border: '1px solid rgba(148, 163, 184, 0.22)',
            background: '#060a12',
          }}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onInit={setReactFlowInstance}
            onDrop={onDrop}
            onDragOver={onDragOver}
            nodeTypes={nodeTypes}
            colorMode="dark"
            fitView
          >
            <Background color="#1e293b" gap={20} />
            <Controls />
            <MiniMap
              nodeColor={n =>
                n.type === 'triggerNode'
                  ? '#10b981'
                  : n.type === 'outputNode'
                  ? '#8b5cf6'
                  : '#6366f1'
              }
              style={{ background: '#0f172a' }}
            />
          </ReactFlow>
        </div>

        <form
          onSubmit={handleSaveWorkflow}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            marginTop: '14px',
            alignItems: 'center',
          }}
        >
          <input
            value={workflowName}
            onChange={e => setWorkflowName(e.target.value)}
            placeholder="Name this visual workflow (saved to SQLite)..."
            style={{
              flex: 1,
              minWidth: '210px',
              padding: '9px 12px',
              borderRadius: '10px',
              border: '1px solid rgba(148, 163, 184, 0.22)',
              background: 'rgba(15, 23, 42, 0.75)',
              color: '#f8fafc',
              fontSize: '13px',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            disabled={savingGraph}
            style={{
              padding: '9px 14px',
              borderRadius: '10px',
              border: '1px solid rgba(129, 140, 248, 0.55)',
              background: 'rgba(99, 102, 241, 0.18)',
              color: '#e0e7ff',
              fontSize: '13px',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            {savingGraph ? 'Saving…' : 'Save to SQLite'}
          </button>

          {savedWorkflows.map(wf => (
            <div
              key={wf.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                borderRadius: '999px',
                border: '1px solid rgba(148, 163, 184, 0.24)',
                background: 'rgba(15, 23, 42, 0.6)',
                overflow: 'hidden',
              }}
            >
              <button
                type="button"
                onClick={() => handleLoadWorkflow(wf)}
                style={{
                  padding: '6px 10px 6px 12px',
                  border: 'none',
                  background: 'transparent',
                  color: '#cbd5e1',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                Load: {wf.name}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteSavedWorkflow(wf.id, wf.name)}
                title="Delete saved workflow"
                style={{
                  padding: '6px 9px',
                  border: 'none',
                  borderLeft: '1px solid rgba(148, 163, 184, 0.16)',
                  background: 'transparent',
                  color: '#94a3b8',
                  fontSize: '11px',
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>
            </div>
          ))}
        </form>

        {studioNotice && (
          <div style={{ marginTop: '10px', fontSize: '12px', color: '#6ee7b7' }}>
            ✓ {studioNotice}
          </div>
        )}

        <form onSubmit={handleRunVisualPipeline} style={{ marginTop: '18px', borderTop: '1px solid rgba(148, 163, 184, 0.14)', paddingTop: '16px' }}>
          <label className="muted" style={{ display: 'block', marginBottom: '6px', fontSize: '12px' }}>
            Execute Connected Graph with Objective
          </label>
          <textarea
            value={flowObjective}
            disabled={runningFlow}
            onChange={e => setFlowObjective(e.target.value)}
            placeholder="Enter a goal to run through the exact agent nodes wired above..."
          />
          <div className="composer-footer">
            <span className="muted">Tip: Click a wire and press Backspace to disconnect, or drag between handles to connect.</span>
            <button type="submit" className="run-button" disabled={runningFlow}>
              {runningFlow ? 'Executing pipeline…' : 'Run Visual Pipeline  →'}
            </button>
          </div>
        </form>

        {/* LIVE STEP-BY-STEP EXECUTION TRACKER */}
        {progressSteps.length > 0 && (
          <div
            style={{
              marginTop: '16px',
              padding: '14px 16px',
              borderRadius: '12px',
              background: 'rgba(15, 23, 42, 0.72)',
              border: '1px solid rgba(148, 163, 184, 0.18)',
              display: 'grid',
              gap: '8px',
            }}
          >
            <div style={{ fontSize: '11px', letterSpacing: '0.08em', color: '#94a3b8', fontWeight: 700 }}>
              LIVE PIPELINE PROGRESS
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {progressSteps.map((step, idx) => {
                const isRun = step.status === 'running'
                const isDone = step.status === 'done'
                const isErr = step.status === 'error'
                return (
                  <div
                    key={`${step.id}-${idx}`}
                    style={{
                      padding: '6px 12px',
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
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {flowError && <div className="error">{flowError}</div>}
      </section>

      {flowResult && (
        <section className="result-panel">
          <div className="result-title" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <span className="success-icon">✓</span>
              <strong>Visual pipeline completed</strong>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => downloadMarkdown(flowResult)}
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
                onClick={() => exportReportPdf(flowResult)}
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
              <span className="tag">TASK {flowResult.id.slice(0, 8)}</span>
            </div>
          </div>
          <pre>{flowResult.result}</pre>
        </section>
      )}
    </>
  )
}
