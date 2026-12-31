# Integración de Nada Personal en Estudio Mirey

Se conserva el prototipo de referencia como un espacio funcional accesible desde el encabezado de Estudio Mirey en `/nada-personal/`. El repositorio de referencia `oviedopalenciad-commits/nada-personal-claude` no se modifica.

## Funciones conservadas en el espacio Nada Personal
- Personaje ilustrado original y recursos embebidos en `assets.js`.
- Bancos de poses, acciones de brazos/manos, expresiones, giros y fondos.
- Animación de texto por visemas y controles de voz del navegador.
- Importación de audio, análisis de envolvente y grabación audiovisual mediante MediaRecorder.
- Guiones temporizados, grabación de acciones y exportación de vídeo e imagen.

## Relación con el editor principal
El animador se ofrece como espacio complementario independiente. Todavía no comparte el modelo de proyecto, rig, keyframes ni biblioteca tipada de Estudio Mirey. No se debe describir como una fusión de motores. La siguiente fase será portar sus bancos de contenido y sistemas de voz/audio al modelo común de Mirey y habilitar transferencia de escenas/proyectos.

## Dependencias y límites
- La voz depende de las voces y capacidades SpeechSynthesis disponibles en el navegador.
- La importación ZIP usa JSZip desde CDN; la importación de imágenes individuales no depende de ello.
- La grabación depende de MediaRecorder y de los formatos soportados por el navegador.
- El prototipo de referencia no contiene un archivo LICENSE. Se conserva como código fuente del proyecto del usuario; no se afirma que sus recursos tengan una licencia pública de redistribución.
- No se ha alterado el repositorio de referencia.
