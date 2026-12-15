export async function streamWorkflow({ apiBase, objective, agentIds, onEvent }) {
  const response = await fetch(`${apiBase}/api/tasks/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      objective,
      agent_ids: agentIds,
    }),
  })

  if (!response.ok) {
    let detail = 'Workflow failed'
    try {
      const errData = await response.json()
      detail = errData.detail || detail
    } catch {
      // Ignore JSON parse error
    }
    throw new Error(detail)
  }

  if (!response.body) {
    throw new Error('Streaming is not supported in this browser.')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let completedTask = null

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''

    for (const rawLine of lines) {
      const line = rawLine.trim()
      if (!line) continue
      const event = JSON.parse(line)
      if (onEvent) onEvent(event)
      if (event.type === 'error') {
        throw new Error(event.detail || 'Workflow execution failed')
      }
      if (event.type === 'complete' && event.task) {
        completedTask = event.task
      }
    }
  }

  if (buffer.trim()) {
    const event = JSON.parse(buffer.trim())
    if (onEvent) onEvent(event)
    if (event.type === 'error') {
      throw new Error(event.detail || 'Workflow execution failed')
    }
    if (event.type === 'complete' && event.task) {
      completedTask = event.task
    }
  }

  if (!completedTask) {
    throw new Error('Workflow ended before returning a final report.')
  }

  return completedTask
}
