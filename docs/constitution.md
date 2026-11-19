# Constitución del Marketplace Estudiantil

1. **Stack mínimo:** solo HTML, CSS y JavaScript clásico; sin dependencias, frameworks, módulos ES, build ni servidor. Se verifica abriendo `index.html` con `file://`.
2. **Specs primero:** toda funcionalidad empieza con una spec breve en `docs/`; código y spec se actualizan juntos en la misma tarea.
3. **Lógica e interfaz separadas:** `app.js` concentra datos, validaciones y estado; el HTML/CSS presenta y los scripts de página solo conectan eventos y renderizan.
4. **Tests sin dependencias:** la lógica se prueba con 'node --test', se hacen pruebas con el flujo principal en un navegador; no se instalan frameworks ni herramientas de test para la app.
5. **Datos protegidos:** tratar localStorage como visible; usar solo datos ficticios y las claves existentes, sin credenciales reales, secretos ni envíos externos. Como excepciones aprobadas, se autorizan únicamente las claves nuevas `marketplace_pedidos`, `marketplace_mensajes` y `marketplace_valoraciones`; `marketplace_valoraciones` es la única excepción nueva y la sexta clave. No se permite ninguna otra clave y el resto de claves y formatos existentes no cambia.
6. **Idioma:** Interfaz y documentación en español. Los identificadores nuevos del código se escriben en español (decisión D-17), de forma coherente con `AGENTS.md` y el código existente.
