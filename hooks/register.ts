import type { EngineInterface, Register } from 'claude-code'

// /clave <nombre>: pide una clave SIN que se vea y la guarda en ~/.claves/<nombre> (solo para el usuario).
// Quien la pide es un programa aparte (en Windows, una ventana): lo que se pega no pasa por el chat, ni por este mod, ni por el modelo.
// Además, si la salida de una herramienta llevara una clave guardada, se tapa antes de que el modelo la lea.

const NOMBRE = /^[a-z0-9][a-z0-9._-]{0,60}$/
const CORTA = 8 // por debajo de esto no se tapa: taparía texto normal

const PEDIR = `
umask 077
d="$HOME/.claves"
mkdir -p "$d" && chmod 700 "$d" || exit 4
trap 'stty echo 2>/dev/null' EXIT
trap 'exit 130' INT
printf '\\033[?2004l\\033[2J\\033[H\\n  Clave «%s»\\n\\n  Pégala y pulsa Intro. No se ve al pegarla: es a propósito.\\n  Intro sin pegar nada, cancela.\\n\\n  > ' "$1"
IFS= read -rs v || exit 3
printf '\\n'
v="\${v//$'\\e[200~'/}"; v="\${v//$'\\e[201~'/}"
v="\${v#"\${v%%[![:space:]]*}"}"; v="\${v%"\${v##*[![:space:]]}"}"
[ -n "$v" ] || exit 3
t=$(mktemp "$d/.tmp.XXXXXX") || exit 4
printf '%s' "$v" > "$t" && mv -f "$t" "$d/$1" || { rm -f "$t"; exit 4; }
`

type Guardada = { nombre: string; valor: string }
let cache: { cuando: number; claves: Guardada[] } | undefined

const esWindows = async ($: EngineInterface): Promise<boolean> =>
  (await $.env.get('OS')) === 'Windows_NT'

async function carpeta($: EngineInterface): Promise<string> {
  const casa = (await esWindows($)) ? await $.env.get('USERPROFILE') : await $.env.get('HOME')

  return `${casa ?? ''}/.claves`
}

// Pide la clave fuera de Claude Code: en Linux y Mac, un programa al que se le cede el terminal;
// en Windows, donde eso no se puede, una ventana propia (pedir.ps1). Ninguno devuelve lo que se pega.
async function pedir($: EngineInterface, nombre: string): Promise<number> {
  const { exitCode } = (await esWindows($))
    ? await $.process.run(
        ['powershell.exe', '-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-File', `${$.plugin.root}/hooks/pedir.ps1`, '-Nombre', nombre],
        { timeoutMs: 600_000 },
      )
    : await $.process.run(['bash', '-c', PEDIR, 'clave', nombre], { terminal: true })

  return exitCode
}

async function nombres($: EngineInterface): Promise<string[]> {
  const dir = await carpeta($)
  if (!(await $.fs.exists(dir))) return []
  const todo = await $.fs.list(dir)

  return todo.filter(f => f.kind === 'file' && NOMBRE.test(f.name)).map(f => f.name)
}

async function guardadas($: EngineInterface): Promise<Guardada[]> {
  if (cache !== undefined && Date.now() - cache.cuando < 15_000) return cache.claves
  const dir = await carpeta($)
  const claves: Guardada[] = []
  for (const nombre of await nombres($)) {
    const valor = await $.fs.read(`${dir}/${nombre}`)
    if (valor.length >= CORTA) claves.push({ nombre, valor })
  }
  claves.sort((a, b) => b.valor.length - a.valor.length)
  cache = { cuando: Date.now(), claves }

  return claves
}

function tapar(dato: unknown, claves: readonly Guardada[]): unknown {
  if (typeof dato === 'string') {
    return claves.reduce(
      (texto, c) => (texto.includes(c.valor) ? texto.replaceAll(c.valor, `[clave ${c.nombre}]`) : texto),
      dato,
    )
  }
  if (Array.isArray(dato)) return dato.map(x => tapar(x, claves))
  if (dato !== null && typeof dato === 'object') {
    return Object.fromEntries(Object.entries(dato).map(([k, v]) => [k, tapar(v, claves)]))
  }

  return dato
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'clave',
      description: 'Guardar una clave en este ordenador sin que pase por el chat',
      argumentHint: '<nombre> | borrar <nombre>',
    })

    return next(e)
  })

  on('command.run', { command: 'clave' }, async ($, e) => {
    const [primera = '', segunda = '', ...resto] = e.args.trim().split(/\s+/)
    const dir = await carpeta($)

    if (primera === '') {
      const lista = await nombres($)

      return {
        text:
          (lista.length === 0 ? 'No hay ninguna clave guardada.' : `Claves guardadas: ${lista.join(', ')}.`) +
          '\nPara guardar una: /clave y un nombre, por ejemplo /clave supabase. La clave se pega después, no aquí.',
      }
    }
    if (primera === 'borrar' && NOMBRE.test(segunda)) {
      if (!(await nombres($)).includes(segunda)) return { text: `No hay ninguna clave «${segunda}».` }
      await $.fs.remove(`${dir}/${segunda}`)
      cache = undefined

      return { text: `Borrada la clave «${segunda}».` }
    }
    if (segunda !== '' || resto.length > 0 || !NOMBRE.test(primera)) {
      return {
        text: 'No he guardado nada. Escribe solo el nombre, en minúsculas y sin espacios (por ejemplo /clave supabase). La clave se pega después, en la pantalla que se abre.',
      }
    }

    const exitCode = await pedir($, primera)
    cache = undefined
    if (exitCode === 3 || exitCode === 130) return { text: `Cancelado: no se ha guardado «${primera}».` }
    if (exitCode !== 0) return { text: `No se ha podido guardar «${primera}» (error ${exitCode}).` }
    const { size } = await $.fs.stat(`${dir}/${primera}`)

    return {
      text: `Guardada la clave «${primera}» (${size} caracteres) en este ordenador.`,
      context: [
        `La clave está en el fichero ~/.claves/${primera} (sin salto de línea al final). Úsala desde ahí, por la entrada estándar o leyéndola en el propio comando, y nunca la imprimas, la repitas ni la escribas en un repositorio.`,
      ],
    }
  })

  on('tool.call', async ($, e, next) => {
    const hecho = await next(e)
    if (hecho.deny !== undefined) return hecho
    const claves = await guardadas($)
    if (claves.length === 0) return hecho
    const antes = JSON.stringify(hecho.result) ?? ''
    const limpio = tapar(hecho.result, claves)
    if (JSON.stringify(limpio) === antes) return hecho

    return { ...(hecho.context === undefined ? {} : { context: hecho.context }), ...(hecho.isError === true ? { isError: true as const } : {}), result: limpio } as typeof hecho
  })
}
