// team-tools.mjs — 队长模式的团队工具(自包含,无外部依赖)。
// 由 preset 行 `- id: team-tools / name: ./plugins/team-tools.mjs` 挂载,
// 相对路径从本预设目录解析;本文件不得 import 任何裸包名——预设本地文件
// 按 Node 常规 ESM 解析,够不到 harness 的 node_modules。
//
// team_list   —— 浏览 roster 中的全部角色(id + 中文名,支持关键词过滤带描述)
// team_brief  —— 提取一个预设的完整人格设定 + 元数据,供队长嵌入子代理 prompt
//
// 注意:parameters 必须给完整 JSON Schema(`type: 'object'` + `properties`),
// 扁平规格会导致模型 API 拒绝该工具(400 INVALID_REQUEST)。

function makeTool({ name, description, parameters, run }) {
  return {
    name,
    description,
    parameters,
    output: {
      schema: { type: 'string' },
      render(_args, value) {
        return [{ type: 'text', text: value }]
      },
    },
    async execute(args) {
      try {
        return await run(args)
      } catch (error) {
        return 'ERROR: ' + (error && error.message ? error.message : String(error))
      }
    },
  }
}

/** 从 agent.cordis.yml 组合文本中提取 persona 行的 text 块(`|-` 或 `>-`)。 */
function extractPersona(composition) {
  const lines = String(composition).split(/\r?\n/)
  let idx = -1
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*text:\s*(\|[-+]?|>[-+]?)\s*$/.test(lines[i])) {
      idx = i
      break
    }
  }
  if (idx < 0) return undefined
  const folded = lines[idx].includes('>')
  const raw = []
  for (let i = idx + 1; i < lines.length; i++) {
    const line = lines[i]
    if (line.trim() === '') {
      raw.push('')
      continue
    }
    if (!/^\s/.test(line)) break
    raw.push(line)
  }
  let min = Infinity
  for (const l of raw) {
    if (l.trim() !== '') min = Math.min(min, l.match(/^\s*/)[0].length)
  }
  if (min === Infinity) return undefined
  const dedented = raw.map((l) => (l.trim() === '' ? '' : l.slice(min)))
  const text = folded
    ? dedented.join(' ').replace(/\s{2,}/g, ' ').trim()
    : dedented.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return text
}

export default {
  name: 'team-tools',
  inject: ['agentPresets', 'tools'],
  apply(ctx) {
    ctx.tools.register(makeTool({
      name: 'team_list',
      description: 'List the agent presets (roles) available to the team: display name and preset id. Pass a query to filter by id/name/description and also see descriptions.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'optional keyword filter on id, name, or description',
          },
        },
      },
      async run(args) {
        const presets = await ctx.agentPresets.list()
        const q = typeof args.query === 'string' ? args.query.trim().toLowerCase() : ''
        const rows = presets.filter((p) => {
          if (q === '') return true
          return [p.id, p.name ?? '', p.description ?? ''].join(' ').toLowerCase().includes(q)
        })
        const lines = rows.map((p) => {
          const head = p.name && p.name !== p.id ? p.name + ' [' + p.id + ']' : p.id
          if (q === '') return head
          return p.description ? head + ' — ' + p.description : head
        })
        return 'presets ' + (q === '' ? '(all)' : 'matching "' + args.query + '"') + ': ' + rows.length + '\n' + lines.join('\n')
      },
    }))

    ctx.tools.register(makeTool({
      name: 'team_brief',
      description: 'Fetch one preset role: its display name, description, and the full persona text from its composition, ready to embed into a subagent brief.',
      parameters: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'preset id from team_list',
          },
        },
        required: ['id'],
      },
      async run(args) {
        const preset = await ctx.agentPresets.resolve(args.id)
        if (preset.broken) return 'ERROR: preset ' + args.id + ' is broken: ' + preset.broken
        const composition = await ctx.agentPresets.read(args.id)
        const persona = extractPersona(composition)
        const head = preset.name && preset.name !== preset.id ? preset.name + ' [' + preset.id + ']' : preset.id
        return [
          '=== 角色:' + head + ' ===',
          preset.description ? '描述:' + preset.description : '',
          '',
          '=== 人格设定(整段嵌入子代理 prompt) ===',
          persona !== undefined ? persona : '(该预设未提供人格段落)',
        ].join('\n')
      },
    }))
  },
}
