# Restaurante FM

El sistema de FuncioMatic para carta, pedidos, cocina, caja y panel de un restaurante. Se instala en la cuenta del negocio y desde ahí funciona en cualquier tablet, celular o computadora.

## Instalarlo con Claude Code

1. Abre Claude Code en la computadora y dile: **instala este repositorio** (y pega el enlace).
2. Claude te pide los datos del negocio y abre un archivo para que pegues la **clave de instalación**. La da FuncioMatic.

## Instalarlo a mano

Necesitas [Git](https://git-scm.com) y [Node 22.13 o más nuevo](https://nodejs.org). En un Windows que no los tiene, abre PowerShell:

```
winget install Git.Git
winget install OpenJS.NodeJS.LTS
```

Cierra esa ventana, abre otra y sigue:

```
git clone https://github.com/funciomatic-IA/restaurante-fm
cd restaurante-fm
node instalar.mjs
```

`node instalar.mjs` siempre dice en qué vas y cuál es el paso que sigue.

## Qué hay aquí

| Archivo | Qué es |
|---|---|
| `instalar.mjs` | El instalador |
| `sistema.fm` | El sistema, cerrado: sin la clave de instalación no abre |
| `version.json` | Qué versión es |
| `CLAUDE.md` | Lo que Claude tiene que saber para instalarlo |

Sin la clave, este repositorio no sirve para instalar nada. Para tener el sistema en tu negocio: [funciomatic.com](https://funciomatic.com) · WhatsApp 932 908 879.

© 2026 FuncioMatic. Todos los derechos reservados. Ver `LICENCIA.md`.
