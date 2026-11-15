# Continuar una misión predefinida y conservar observaciones durante cortes

Estado: conservación y envío aceptados en Q2 de la ronda 6; continuidad de misión aceptada como objetivo en Q1 de la ronda 7.

Ante conectividad intermitente, el T.A.T.U. conserva localmente las observaciones que obtenga y las envía al recuperar conexión, manteniendo su momento de captura. Elegimos preservar evidencia y hacer visible su antigüedad, en lugar de depender de una transmisión ininterrumpida o presentar datos atrasados como actuales.

El objetivo aceptado es que el T.A.T.U. pueda continuar una misión previamente definida aunque pierda conexión, sin requerir instrucciones continuas del dashboard para ejecutar el recorrido. Esta capacidad debe contrastarse con el equipo de electrónica y navegación antes de presentarla como demostrada.

## Consecuencias

- La interfaz muestra la desconexión y la antigüedad de la última información recibida; una posición anterior se identifica como última ubicación conocida.
- Las observaciones recibidas después de un corte conservan su hora de captura, distinta del momento de recepción.
- Durante la desconexión no se ofrece supervisión remota en tiempo real.
- Se debe dimensionar y verificar el almacenamiento local y la recuperación del envío durante la definición de arquitectura y del piloto.
- La pérdida de conexión por sí sola no debe obligar a detener la misión predefinida si el vehículo dispone de las capacidades locales necesarias para ejecutarla.
- Las condiciones locales que sí obligan a detenerse, por ejemplo un problema de navegación, quedan pendientes de definición y verificación con electrónica; no se presupone que estén resueltas.
