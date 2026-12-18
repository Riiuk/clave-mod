# clave

Un mod para [Claude Code](https://claude.com/claude-code) que guarda claves y contraseñas en tu ordenador **sin que pasen por el chat ni lleguen al modelo**.

Escribes `/clave` y un nombre, se abre una pantalla aparte, pegas la clave ahí (no se ve) y pulsas Intro. Claude solo se entera del nombre, de cuántos caracteres tiene y del fichero donde está. Después puede usarla desde ahí para configurar lo que le pidas, en cualquier sesión.

## Instalar

En una sesión de Claude Code en el terminal:

```
/plugin install clave --marketplace Riiuk/clave-mod
```

Contesta `y` para añadir el marketplace y elige el ámbito de usuario, para tenerlo en todas las sesiones.

O desde una terminal:

```
claude plugin install clave --marketplace Riiuk/clave-mod
```

## Usar

| Escribes | Qué hace |
|---|---|
| `/clave supabase` | Pide la clave en una pantalla aparte y la guarda como `supabase`. Si ya existía, la cambia. |
| `/clave` | Enseña los nombres de las claves guardadas, nunca los valores. |
| `/clave borrar supabase` | La borra. |

El nombre va en minúsculas y sin espacios. Intro sin pegar nada, o Ctrl+C, cancela.

## Cómo funciona

- **Guardar en Linux y Mac:** la pantalla es un programa aparte (`bash`) que se queda con el terminal mientras dura. Lo que pegas no pasa por el chat, ni por el mod, ni por el modelo.
- **Guardar en Windows:** Claude Code no cede el terminal en Windows, así que se abre una ventana propia (PowerShell) con una casilla de contraseña. Tampoco devuelve lo que pegas.
- **Dónde:** en `~/.claves/<nombre>` (en Windows, `%USERPROFILE%\.claves\<nombre>`), con permisos solo para tu usuario.
- **Red de seguridad:** si la salida de una herramienta contiene una clave guardada de 8 caracteres o más, se cambia por `[clave nombre]` antes de que el modelo la lea.

## Lo que no hace

- **No cifra los ficheros.** Quien pueda usar tu sesión del ordenador puede leerlos, igual que con un `.env`. No sustituye a un gestor de contraseñas.
- **No protege lo que escribas en el chat** ni lo que pongas detrás del nombre en la línea de `/clave`: eso sí llega al modelo.
- **La red de seguridad no es una garantía.** Solo tapa la clave si sale tal cual; si un programa la enseña codificada o partida, pasa.
- **Windows está sin probar** en un equipo real todavía.
- En Linux y Mac solo funciona en una sesión de Claude Code en el terminal (necesita `bash`).
- Solo admite claves de una línea.

## Desarrollo

```
claude plugin validate .
claude plugin test .
```

## Licencia

[MIT](LICENSE)
