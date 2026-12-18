import { expect, test } from 'claude-code/testing'

const VALOR = 'ficticia-0123456789'

// Lo que hay debajo del mod: un ordenador de mentira con una clave guardada.
function ordenador(on: any, pasos: string[], windows = false): void {
  on('env.get', (_: unknown, e: any) => ({ value: e.name === 'OS' ? (windows ? 'Windows_NT' : undefined) : '/casa' }))
  on('fs.exists', () => ({ value: true }))
  on('fs.list', () => ({
    value: [{ name: 'supabase', kind: 'file', size: VALOR.length, mtimeMs: 0, isLink: false }],
  }))
  on('fs.read', () => ({ value: VALOR }))
  on('fs.stat', () => ({ value: { kind: 'file', size: VALOR.length, mtimeMs: 0, isLink: false, version: 1 } }))
  on('process.run', (_: unknown, e: any) => {
    pasos.push(JSON.stringify(e))

    return { value: { exitCode: 0, stdout: '', stderr: '' } }
  })
}

test('la salida de una herramienta no enseña una clave guardada', async ($, on) => {
  ordenador(on, [])
  on('tool.call', () => ({ result: { stdout: `antes ${VALOR} despues`, stderr: '', interrupted: false } }))
  const r: any = await $.tool.call({ tool: 'Bash', command: 'cat x' } as any)
  const texto = JSON.stringify(r)
  expect(texto.includes(VALOR)).toBe(false)
  expect(texto.includes('antes [clave supabase] despues')).toBe(true)
})

test('una salida sin claves pasa tal cual', async ($, on) => {
  ordenador(on, [])
  on('tool.call', () => ({ result: { stdout: 'nada', stderr: '', interrupted: false } }))
  const r: any = await $.tool.call({ tool: 'Bash', command: 'ls' } as any)
  expect(r.result.stdout).toBe('nada')
})

test('/clave abre el programa con el nombre y no enseña el valor', async ($, on) => {
  const pasos: string[] = []
  ordenador(on, pasos)
  const r: any = await $.command.run({ command: 'clave', args: 'supabase' } as any)
  expect(r.text).toBe('Guardada la clave «supabase» (19 caracteres) en este ordenador.')
  expect(r.context[0].includes('~/.claves/supabase')).toBe(true)
  expect(pasos.length).toBe(1)
  expect(pasos[0]?.includes('terminal')).toBe(true)
  expect(pasos[0]?.includes('powershell')).toBe(false)
})

test('una clave pegada en la línea del comando no se guarda ni se repite', async ($, on) => {
  const pasos: string[] = []
  ordenador(on, pasos)
  const r: any = await $.command.run({ command: 'clave', args: `supabase ${VALOR}` } as any)
  expect(pasos.length).toBe(0)
  expect(r.text.includes(VALOR)).toBe(false)
  expect(r.text.startsWith('No he guardado nada')).toBe(true)
})

test('en Windows abre la ventana, no el terminal', async ($, on) => {
  const pasos: string[] = []
  ordenador(on, pasos, true)
  const r: any = await $.command.run({ command: 'clave', args: 'supabase' } as any)
  expect(r.text.startsWith('Guardada la clave «supabase»')).toBe(true)
  expect(pasos.length).toBe(1)
  expect(pasos[0]?.includes('powershell.exe')).toBe(true)
  expect(pasos[0]?.includes('pedir.ps1')).toBe(true)
  expect(pasos[0]?.includes('"terminal"')).toBe(false)
})
