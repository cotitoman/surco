# Surco

App para iPhone (Expo / React Native) para tu colección de vinilos.

## Abrirla en tu iPhone

1. Instala **Expo Go** desde la App Store.
2. Con el iPhone y el PC en el mismo Wi-Fi, ejecuta en esta carpeta:

   ```powershell
   & "$HOME\nodejs-portable\node.exe" node_modules/expo/bin/cli start
   ```

3. Si Windows pregunta por el firewall, permite redes privadas. Escanea el código QR con la cámara del iPhone.
   Si ya no existe `node_modules`: `& "$HOME\nodejs-portable\npm.cmd" install`.

## Conectar los servicios

| Servicio | Para qué | Dónde |
|---|---|---|
| Discogs | Catálogo completo, ediciones chilenas en vivo, importar colección | App, Ajustes, Discogs: pega tu clave personal |
| Spotify | Recomendaciones según tus canciones más escuchadas | App, Ajustes, Spotify: sigue los pasos y pega el Client ID |
| Supabase | Cuentas, bibliotecas de otras personas, aportes compartidos | Archivo `.env` (copia `.env.example`) |
| Claude | Recomendaciones con IA | Secreto del servidor en Supabase |

### App web (GitHub Pages)

Cada cambio en `main` pasa las pruebas y publica la app con `.github/workflows/web.yml`. En el iPhone: abrir la página en Safari, Compartir, Agregar a inicio. La app supone que vive en `/surco` (`baseUrl` en `app.json`, `public/index.html`); si cambia el nombre del repositorio, hay que cambiarlo ahí.

Las claves secretas (`DISCOGS_TOKEN`, `ANTHROPIC_API_KEY`) van solo en Supabase, nunca en este repositorio.

### Servidor (Supabase)

1. Crea un proyecto y aplica `supabase/migrations/20261214000000_inicio.sql`.
2. Publica las funciones `discogs` y `recomendar` (carpeta `supabase/functions`).
3. En Edge Functions, Secrets, agrega `DISCOGS_TOKEN` y `ANTHROPIC_API_KEY`.
4. Copia `.env.example` como `.env`, completa la URL y la clave pública, y reinicia la app.

El proyecto "Surco" ya tiene hechos los pasos 1, 2 y 4. Falta el 3.

**Correos de confirmación:** el envío incluido en Supabase solo llega a miembros de tu organización y con un tope bajo por hora. Para que se registren otras personas, configura un servidor de correo propio (Authentication, Emails, SMTP) y cambia Site URL (Authentication, URL Configuration), que por defecto apunta a localhost.

Sin servidor la app funciona en el teléfono: biblioteca, catálogo, qué escuchar y sugerencias sin IA. La comunidad muestra datos de ejemplo.

## Cómo está organizada

- `app/`: pantallas. `src/ui/`: componentes y colores. `src/lib/`: lógica.
- `src/data/beatlesChile.ts`: discografía chilena de The Beatles con sus fuentes.
- `supabase/`: base de datos, permisos y funciones.
- `tests/`: `npm test` prueba la lógica y los permisos de la base en un Postgres real.

## Límites que conviene conocer

- **Spotify y la IA**: las reglas de Spotify prohíben entregar sus datos a modelos de IA y también analizarlos para crear perfiles. Por eso ese cálculo es propio y se hace en el teléfono. Antes de publicar la app, pide a Spotify que confirme este uso.
- **Spotify en desarrollo**: admite 5 usuarios y la cuenta dueña necesita Premium.
- **Discogs**: 60 consultas por minuto por clave; con muchos usuarios simultáneos la clave del servidor se queda corta. Las imágenes y datos de venta tienen límites de uso comercial: revisa sus términos antes de cobrar por la app.
- **App Store**: hace falta una cuenta de Apple Developer (de pago) y agregar denunciar y bloquear usuarios, que Apple exige en apps con contenido de personas.
