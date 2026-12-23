# Candelaria Wasi

Web para planificar una visita a la Festividad de la Virgen de la Candelaria en Puno, comparar el presupuesto de alojamiento y publicar hospedajes.

## Ejecutar localmente

Requiere Node.js 24 o posterior. No usa dependencias externas.

En Windows, instala Node.js LTS desde [nodejs.org](https://nodejs.org/en/download/), cierra y vuelve a abrir PowerShell, y ejecuta desde la carpeta del proyecto:

```powershell
.\iniciar.ps1
```

También puedes ejecutar `node server.mjs` desde esta carpeta.

```powershell
Set-Location 'C:\Users\ASUS\OneDrive\Documents\ChatGPT\Aplicacion Candelaria'
node .\server.mjs
```

Abre <http://localhost:8080>.

El servicio usa SQLite (`data/candelariawasi.sqlite`). Puedes cambiar la carpeta de datos con `DATA_DIR`.

## Ejecutar con Docker

```powershell
docker compose up --build
```

Abre <http://localhost:8080>. Docker Compose conserva SQLite en el volumen `candelariawasi-data`.

## Funciones

- Presupuesto total de hospedaje, noches y viajeros.
- Orientación de precio: barato, normal o exceso, comparada con el precio promedio publicado para la capacidad elegida.
- Alojamientos de referencia de demostración y anuncios guardados en SQLite.
- Publicación de hospedaje con contacto opcional por WhatsApp.
- Mapa incrustado de OpenStreetMap y enlaces de navegación.
- Mini Candelaria en pixel art con consejos de viaje.

Los alojamientos de demostración no representan disponibilidad real; el sitio lo indica junto al catálogo. El clasificador es un comparador transparente basado en los anuncios guardados. Para usar un modelo de IA externo en producción, define e integra un proveedor y una fuente de precios verificada.
