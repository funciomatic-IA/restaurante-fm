# Restaurante FM · cómo se instala

Alguien de FuncioMatic te pidió instalar este repositorio en la computadora de un negocio. Háblale en español, con palabras simples: no sabe de programación. Haz tú todo lo que puedas y pídele solo lo que es suyo.

**Empieza siempre por `node instalar.mjs`:** dice en qué va y cuál es el paso que sigue.

## Antes

- Hace falta Git y Node 22.13 o más nuevo. Si faltan en Windows: `winget install Git.Git` y `winget install OpenJS.NodeJS.LTS`, con su permiso. Después se abre una consola nueva.
- Todo se corre con `node instalar.mjs …`. No uses `npx wrangler` a mano: en un Windows nuevo PowerShell no lo deja correr, y la cuenta del negocio se guarda aparte de cualquier otra que haya en esa computadora.
- El negocio necesita **su propia cuenta de Cloudflare** (dash.cloudflare.com, gratis para empezar), con **su** correo. La crea la persona, no tú.

## Los pasos

1. **La clave.** Corre `node instalar.mjs clave` en segundo plano. Se abre un archivo: la persona pega ahí la clave de instalación, guarda y cierra. **Nunca le pidas la clave en el chat** ni la escribas tú. El archivo se borra solo.
2. **La ficha.** Pregunta, de a pocos: nombre del negocio, correo del dueño, WhatsApp de pedidos, dirección, horario, cuántas mesas, si tiene dominio propio, y su logo en PNG. Si el logo no es cuadrado, prepara además un ícono cuadrado de 512 por 512 con el logo completo y aire alrededor. Con eso: `node instalar.mjs ficha --nombre "…" --correo … --whatsapp … --logo … --icono …`
3. **Probar aquí.** `node instalar.mjs probar` en segundo plano. Abre la dirección que imprime y haz un pedido de prueba: tiene que aparecer en la cocina. Se entra al panel con el código que imprime.
4. **La cuenta.** Pídele primero que entre a dash.cloudflare.com con la cuenta **del negocio**, en su celular o en esta computadora. Recién entonces corre `node instalar.mjs entrar` en segundo plano: imprime una dirección y un código. Pásale los dos; ella revisa el código y toca «Allow». Tiene 5 minutos. Tú no escribes contraseñas ni aceptas por ella. Si se abrió otra cuenta: `node instalar.mjs salir` y de nuevo `entrar`.
5. **Publicar.** `node instalar.mjs publicar` muestra la cuenta que está abierta. Léele el nombre a la persona y **espera su sí** antes de repetirlo con `--cuenta <número>`.
6. **Entrar.** Imprime un código para el dueño, que dura 20 minutos. Que entre él, en su celular.
7. **Dejarlo listo.** En su sistema, **/puesta-en-marcha** dice lo que falta para abrir: su carta, sus medios de pago, su equipo y sus tablets.
8. **Su dominio,** si tiene: los clics que imprime el paso 5. Los registros de correo del dominio (MX y TXT) no se tocan.

## Para pasarlo a la versión nueva

`git pull` · `node instalar.mjs clave` · `node instalar.mjs actualizar`. Lo que el dueño ya guardó no se toca.

## Reglas

- `sistema/` y `armado/` no se editan: se vuelven a armar en cada versión y el cambio se pierde. Si algo falla o falta, anótalo y díselo a FuncioMatic, que lo arregla para todos.
- Lo del negocio vive en `local/` y en su base. No se sube a ningún repositorio.
- No inventes precios, platos ni datos del negocio. La carta que trae es de ejemplo y lo dice en pantalla hasta que el dueño pega la suya en **/mi-carta**.
- Nada de publicar, borrar o cambiar el dominio sin el sí de la persona.
- Si un paso falla, di qué falló tal cual. No lo des por hecho.
