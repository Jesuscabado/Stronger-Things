# Guía de StrongerThings

Cómo funciona la aplicación, pensada para jugadores y Directores de Juego (DM).

## 1. Empezar

1. **Regístrate** con email y contraseña, o entra con tu cuenta de Google.
2. La primera vez verás una ventana de bienvenida con un resumen de las secciones. Puedes volver a leer la ayuda de cada página en el recuadro de introducción que aparece arriba.
3. El menú superior cambia según tu rol (jugador, DM o administrador). En el móvil se abre con el botón de menú.

## 2. Roles: qué ve cada uno

| Rol | Qué puede hacer |
|---|---|
| **Jugador** (por defecto) | Personajes, catálogo de objetos, hechizos y crónicas. |
| **Director de Juego (DM)** | Todo lo anterior, más **Campañas**, sesiones y **Bestiario**. En su menú, «Campañas» sustituye a «Personajes». |
| **Administrador** | Panel **Admin**: usuarios, roles, estadísticas y contenido del SRD. Acceso a Mapas. |
| **Acceso a Mapas** | Permiso aparte que concede un administrador a cualquier usuario. |

El rol de DM y el acceso a Mapas **los concede un administrador** (ver `README.md`, apartado «Permisos»). Si no ves «Campañas», «Bestiario» o «Mapas», pídeselo a quien administra tu servidor.

## 3. Jugadores

### Personajes
- **Crear personaje:** atributos, clase, raza, trasfondo, puntos de golpe, habilidades, personalidad, aspecto e idiomas. Los modificadores se calculan solos.
- **Inventario:** añade objetos del catálogo con el buscador (escribe para filtrar). Cada objeto puede equiparse, tener nombre propio y durabilidad.
- **Monedero:** edita oro, plata y cobre desde la ficha.
- **Hechizos:** asigna al personaje los hechizos que conoce.
- **Diario:** cada personaje tiene su diario de aventuras.

### Hoja de personaje
- **Imprimir:** hoja A4 desde el navegador.
- **PDF rellenable:** descarga la hoja oficial en PDF con los datos de tu personaje ya escritos, ábrela y edítala en tu lector de PDF.
- **Importar PDF:** en «Personajes» elige *Importar hoja PDF*. Verás una vista previa de lo que se va a leer y confirmas antes de crear el personaje. Sirve para traer partidas ya empezadas desde:
  - la hoja rellenable de StrongerThings;
  - la hoja rellenable **oficial de D&D 5e** (en inglés). Los objetos y conjuros que no estén en el catálogo se anotan como texto en *Tesoro* y *Rasgos adicionales*. Revisa raza, clase y equipo en la vista previa.
  - No se leen fotos, escaneos ni PDF sin campos rellenables.

### Guía de clases
Cada personaje tiene una pestaña **Guía** con lo que puede hacer su clase en combate y consejos para interpretarla y jugarla mejor. La guía completa de las 13 clases, con un repaso de las acciones de un turno, está en `/classes`; también se enlaza desde el formulario de creación de personaje.

### Catálogo y hechizos
- **Catálogo:** armas, armaduras, pociones y objetos maravillosos del SRD. Los del SRD son de consulta; puedes crear los tuyos.
- **Hechizos:** por escuela y nivel, con descripción, alcance, duración y componentes. Los hechizos del SRD son de consulta; puedes crear los tuyos.

### Crónicas
Historial de las sesiones de las campañas en las que participas.

## 4. Directores de Juego

- **Campañas:** crea campañas, añade aventureros, planifica sesiones y lleva el log de lo que ocurre en cada una. Hay notas privadas del DM y notas compartidas con los jugadores, y encuestas de disponibilidad.
- **Bestiario:** monstruos del SRD más los tuyos. Añádelos al *pool* de cada campaña.
- **Mapas** (si tienes acceso): editor táctico con pintura de terreno, tokens vinculados al bestiario y generación de mapas con IA a partir de una descripción. Vincula mapas a sesiones.

## 5. Mi cuenta

Pulsa tu nombre en el menú:
- **Apariencia:** elige el estilo visual (Clásico, Manuscrito, Castillo, Taberna o PSone). Se guarda en tu cuenta.
- **Tema claro/oscuro:** botón del sol o la luna en el menú.
- **Eliminar cuenta:** borra tu cuenta y todos tus datos. No se puede deshacer. También hay una página pública en `/delete-account`.

## 6. Administradores

- **Admin → usuarios:** promover o degradar administradores, asignar o quitar el rol de **DM**, conceder acceso a **Mapas** y a **Campañas**, y eliminar usuarios.
- No puedes cambiar tus propios roles desde el panel: lo hace otro administrador.
- Los objetos, hechizos y monstruos del SRD solo los edita un administrador.

## 7. Preguntas frecuentes

- **No veo «Campañas» ni «Bestiario».** Falta el rol de DM.
- **No veo «Mapas».** Falta el permiso de Mapas.
- **Importé un PDF y faltan datos.** Solo se leen los campos rellenables de la hoja de StrongerThings y de la oficial en inglés. Revisa la vista previa antes de confirmar.
- **No veo el cambio de estilo.** Prueba a recargar sin caché o en una ventana privada.
