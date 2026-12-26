# Ascent · El complejo de lanzamiento, en miniatura

> Una miniatura viva a escala **1:400** del complejo de lanzamiento LC-39A (era del transbordador espacial), medida a partir de los planos oficiales y situada sobre el terreno real. Puedes lanzarla.

**Autor:** Ivan Requena Puig  
**Versión del build original:** r04 · commit `0c97098a` · tag CDN `ascent-v2`  
**Idioma de esta distribución:** Español (UI completa traducida)

---

## Capturas / vista general

### Portada — cuenta atrás y botón Lanzar
![Portada con cuenta atrás T−0:10 y botón Lanzar](screenshots/01-hero.png)

### Apilamiento — orbitador, tanque y propulsores
![Apilamiento despiezado: orbitador, tanque y propulsores](screenshots/02-stack.png)

### Plataforma — torre fija, estructura giratoria y trinchera
![Plataforma con torre fija, estructura giratoria y trinchera de llamas](screenshots/03-pad.png)

### Traslado — crawler desde el VAB hasta la rampa
![Traslado del crawler desde el VAB hasta la rampa](screenshots/04-rollout.png)

### Horas — ciclo día / noche
![Ciclo día/noche: amanecer → mediodía → atardecer → noche](screenshots/05-hours.png)

### Despegue — motores principales y nube de vapor
![Despegue con motores principales y nube de vapor](screenshots/06-launch.png)

---

## Funcionalidades

### 1. Lanzamiento interactivo
- Cuenta atrás automática (T−).
- Botón **Lanzar / Retener la cuenta / Reanudar / Motores principales / Despegue**.
- Puedes retener la cuenta antes del encendido de los motores principales y reanudarla.
- Animación de despegue con chorros, vapor y física de la plataforma de agua.

### 2. Capítulos narrativos (scroll)
Navegación por capítulos con scroll suave (Lenis):

| Capítulo | Contenido |
|----------|-----------|
| **Lanzamiento** | Hero + control de cuenta atrás |
| **Apilamiento** | Orbitador, tanque ET y dos SRB; despiece por puntos de anclaje reales |
| **Plataforma** | Torre fija (FSS), estructura giratoria (RSS), brazo de acceso, campana de ventilación, torre de agua, esferas LOX/LH2 |
| **Traslado** | Salida del VAB sobre el crawler, a ~1,6 km/h, nivelado hasta la rampa |
| **Horas** | Un día completo en la costa: arrastra el sol o sigue el scroll |
| **Visita** | Exposición ficticia en Rotterdam, Lisboa y Copenhague; reserva de entradas por correo |

### 3. Iluminación y atmósfera
- Presets: **Amanecer, Mañana, Mediodía, Atardecer, Noche**.
- Cielo dinámico, niebla, tone mapping AgX, sombras PCF.
- Soporte **WebGPU** (preferido) con fallback.

### 4. Modelo a escala real
- Geometría medida a partir de:
  - Planos públicos **HAER** (Historic American Engineering Record).
  - **Lidar 2007** del pad.
  - Escaneo de museo **CC0** del fuselaje de un orbitador.
- Sistema de coordenadas: transversal Mercator centrado en el pad (NAD83 / NAVD88).
- Escala de la miniatura de exposición: **1:400** sobre mesa de ~5 m.

### 5. Accesibilidad y detalle de UI
- Skip link, textos `visually-hidden`, `aria-live` en el reloj.
- Preferencia `prefers-reduced-motion`.
- Efecto «glass» con glints reactivos al puntero.
- Selector de ciudad / día / hora y contador de entradas (adulto / menores de 16).

---

## Stack tecnológico

| Capa | Tecnología |
|------|------------|
| **3D / render** | [Three.js](https://threejs.org/) **0.186.1** (WebGPU + TSL + addons) |
| **Scroll** | [Lenis](https://github.com/darkroomengineering/lenis) 1.3.26 |
| **Estilos** | CSS moderno (custom properties, `@font-face`, backdrop-filter, glassmorphism) |
| **Tipografías** | Archivo Expanded + Geist (variable fonts) |
| **Datos de sitio** | JSON medidos (`site-*.json`, `stack-*.json`, `vab-*.json`, `terrain/`) |
| **Modelos** | GLB (stack, crawler, pad) servidos desde CDN jsDelivr |
| **Empaquetado original** | Single-file gzip + iframe srcdoc (aura / sf-build) |
| **Esta distribución** | Archivos separados + UI en español |

Dependencias externas (CDN):

```
three@0.186.1
lenis@1.3.26
VanhDc/aura-assets@ascent-v2  (modelos GLB + fuentes)
```

---

## Estructura del proyecto

```
ascent-es/
├── README.md                 ← este archivo
├── index.html                ← entrada (lang=es)
├── css/
│   └── style.css             ← estilos completos + fuentes CDN
├── js/
│   ├── main.js               ← aplicación Three.js (UI en español)
│   └── boot.js               ← runtime original del empaquetador
├── assets/
│   └── terrain/
│       ├── layout.json
│       └── terrain.json
├── bundle/
│   ├── site-zznhqB4v.json    ← medidas del pad / estructuras
│   ├── stack-CXEGeBOX.json   ← datos del apilamiento
│   └── vab-f2e1loQL.json     ← datos del VAB / crawlerway
└── screenshots/              ← capturas embebidas en este README
```

Los **modelos 3D (.glb)** y las **fuentes .woff2** se cargan desde el CDN oficial del build (`cdn.jsdelivr.net/gh/VanhDc/aura-assets@ascent-v2/...`). Hace falta conexión a internet la primera vez.

---

## Cómo ejecutarlo

Necesitas un servidor HTTP local (los módulos ES y el fetch de JSON no funcionan bien con `file://`).

```bash
# Opción A — Python
cd Ascent
python3 -m http.server 8080

# Opción B — Node
npx serve .

# Opción C — PHP
php -S localhost:8080
```

Abre `http://localhost:8080` en un navegador moderno con soporte WebGPU (Chrome / Edge recomendados).

---

## Controles

| Acción | Control |
|--------|---------|
| Avanzar capítulos | Scroll o clic en la navegación superior |
| Lanzar / retener | Botón central «Lanzar» |
| Cambiar hora del día | Selector de iluminación (Amanecer… Noche) o capítulo Horas |
| Explorar el apilamiento | Capítulo Apilamiento + botones de partes |
| Reservar visita | Capítulo Visita → ciudad, día, hora, entradas → correo |

---

## Créditos y autoría

- **Autor de esta distribución y README:** Ivan Requena Puig  
- **Contenido visual / técnico original:** build «Ascent» (r04, aura-assets / ascent-v2).  
- Fuentes de datos: planos HAER, lidar 2007, escaneo de museo CC0.  
- Exposición y taquilla son **ficticias**; no hay aval de ninguna agencia espacial.

> Construido a partir de los planos públicos oficiales (HAER), lidar de 2007 y un escaneo de museo CC0. Exposición ficticia; sin marcas de agencias ni aval oficial.

---

## Notas técnicas

- Preferencia WebGPU; si no está disponible, el renderer cae a un backend compatible.
- El sistema de coordenadas del pad está documentado en `bundle/site-zznhqB4v.json` (`conventions`).
- La UI de textos se centraliza en el objeto de copia dentro de `js/main.js` (constantes `dt`, `ft`, `pt`, `mt`, `ht`, `gt`, `xt`, `yt`, `bt`).
- Esta versión separa HTML / CSS / JS / datos para facilitar lectura, traducción y mantenimiento.

---

## Licencia de esta distribución

El empaquetado, la traducción al español y el README son obra de **Ivan Requena Puig**.  
Los assets originales (modelos, datos de terreno, build) pertenecen a sus respectivos autores y se referencian desde el CDN público del proyecto Ascent.

---

*Ascent — el complejo de lanzamiento, en miniatura.*
