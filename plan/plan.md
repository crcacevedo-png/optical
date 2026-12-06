# Páginas legales públicas de Cortexia Optical

Cuatro páginas públicas (Privacidad, Términos, Reembolsos y Cookies) en español de Guatemala, accesibles sin iniciar sesión y enlazadas desde las pantallas públicas y desde el sistema autenticado.
Esta entrega se limita a las páginas legales. PostHog no se toca, y la retención, exportación y borrado tras cancelación quedan para entregas posteriores.

## Para quién es

- Visitantes y futuras ópticas que quieren leer las condiciones antes de registrarse o contratar.
- Administradores de ópticas clientes, que necesitan consultar sus obligaciones y las de Cortexia.
- El equipo de Cortexia Technologies LLC, que debe poder actualizar el texto legal sin tocar código de pantallas.

## Funcionalidades y experiencia

- Cuatro rutas públicas: `/privacidad`, `/terminos`, `/reembolsos` y `/cookies`. Se declaran antes de la ruta comodín, de modo que ya no redirigen a `/dashboard`.
- Un solo componente de página legal que lee cada documento desde un archivo de texto con encabezado de versión y fecha de vigencia.
- Cada página muestra título, «Última actualización» (fecha de vigencia), versión, índice lateral con las secciones y el contenido.
- Pie de página con las cuatro políticas en `/login`, `/registro`, `/contacto`, `/solicitar-plan`, `/forgot-password` y en el diseño del sistema autenticado.
- Contenido en borrador, con la marca `[[PENDIENTE: ...]]` visible donde falte una decisión.
  - **Privacidad:**
    - Cortexia es encargado de los datos de pacientes y cada óptica es la responsable.
    - Proveedores: MongoDB Atlas, Emergent Object Storage, Resend y Stripe, todos con operación en EE. UU. Sección ancla `#proveedores`.
    - Derechos de acceso, rectificación, eliminación y oposición por solicitud a info@cortexiagt.com.
    - Portabilidad mediante la exportación existente.
    - Retención: 3 meses tras la cancelación o suspensión. En el mes 1 el administrador exporta por sí mismo; en los meses 2 y 3 solo por solicitud; después se borra de forma definitiva.
    - No se citan leyes de datos de ningún país.
  - **Términos:**
    - Titular Cortexia Technologies LLC.
    - Planes y límites.
    - Cláusula de tratamiento de datos: la óptica responde por haber obtenido el consentimiento de sus pacientes.
    - Suspensión por impago con 3 días de gracia.
    - Al cancelar, la cuenta queda suspendida y no pasa al plan Gratis.
    - Retención y borrado a los 3 meses.
    - Ley aplicable y jurisdicción: `[[PENDIENTE: estado de registro de la LLC]]`.
  - **Reembolsos:**
    - Suscripción en Stripe, en USD, mensual o anual.
    - No hay reembolso por meses o períodos parciales, ni en plan mensual ni anual.
    - El cambio de plan prorratea.
    - Los cobros duplicados o por error del sistema sí se devuelven.
    - Qué ocurre al cancelar (inmediato o al fin del período): `[[PENDIENTE: confirmar comportamiento real del sistema]]`.
  - **Cookies:**
    - Solo cookies esenciales: `access_token`, `refresh_token` y `csrf_token`, con finalidad y duración.
    - La afirmación «sin cookies de analítica ni de publicidad» no se publica mientras PostHog siga activo. Queda como `[[PENDIENTE: depende de la decisión sobre PostHog]]`.
- Corrección de texto en Configuración: reemplazar «nunca son compartidos con terceros» por «no vendemos ni cedemos datos; solo los procesan proveedores que trabajan por cuenta de Cortexia», con enlace a `/privacidad#proveedores`.
- La página principal declara idioma español y una descripción propia de Cortexia Optical.
- La fuente Inter se sirve desde el propio sitio; no se envía la IP a Google y no se menciona Google Fonts en las políticas.

## Flujo de usuario

1. Un visitante entra a `/login`, `/registro`, `/contacto`, `/solicitar-plan` o `/forgot-password` y ve el pie con las cuatro políticas.
2. Abre una política sin iniciar sesión y navega por secciones con el índice lateral.
3. Un administrador autenticado abre las mismas páginas desde el pie del sistema y vuelve a su trabajo.
4. En Configuración, el enlace de proveedores lleva directo a la sección de proveedores de la política de privacidad.

## Estilo visual

- Mismo diseño que las páginas públicas actuales (registro y formulario público de leads): mismos colores, tipografía y componentes.
- Texto legible a ancho de lectura cómodo, índice lateral fijo en pantallas grandes y colapsado en móvil.
- Los avisos `[[PENDIENTE]]` se resaltan para que no pasen inadvertidos en el borrador.

## Fases de implementación

1. **MVP, se construye ahora:** las cuatro páginas, el componente y el contenido en borrador, el pie de página en las pantallas indicadas, la fuente Inter local y las dos correcciones (texto de Configuración, idioma y descripción de la página principal).
2. **Aceptación y versiones:** checkbox de aceptación en `/registro` con enlaces en pestaña nueva, enlace a Privacidad en `/contacto`, registro de versión de términos y privacidad con fecha de aceptación en registro y leads, y modal de re-aceptación para el administrador al cambiar la versión.
3. **Retención, PostHog y borrado:**
   - Retiro de PostHog.
   - Fecha de suspensión y motivo.
   - Exportación de datos durante 30 días tras la suspensión.
   - Mensaje en el muro de pago.
   - Correos de aviso a los días 0, 25 y 83.
   - Borrado definitivo a los 90 días con simulación previa, pantalla para el superadmin y lista de colecciones aprobada antes de activarlo.

## Supuestos

- «No toque PostHog, solo páginas legales» se interpreta así: el script de PostHog queda intacto y las fases 2 y 3 no se construyen ahora.
- Los pies de página y las dos correcciones de texto entran en esta entrega por ser parte de las páginas legales; el checkbox de aceptación y el registro de versiones quedan en la fase 2.
- Como PostHog sigue activo, las páginas no afirman «sin analítica»; se declara como pendiente.
- Los textos de retención y exportación describen la regla acordada (3 meses, mes 1 por cuenta propia) aunque el sistema aún no la aplique; las políticas se publican sabiendo que esa parte llega en la fase 3.
- La versión inicial de cada documento es 1.0, con la fecha de vigencia del día de publicación.
- Los textos son un borrador de buena práctica, no asesoría legal, y deben ser revisados antes de producción.
- La duración exacta de cada cookie se redacta con valores razonables y se marca `[[PENDIENTE]]` si debe confirmarse.
