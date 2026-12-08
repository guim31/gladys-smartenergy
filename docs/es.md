# smartENERGY

Los precios horarios de la tarifa de electricidad dinámica
[smartCONTROL](https://www.smartenergy.at/smartcontrol) de smartENERGY (Austria) en Gladys:
el precio de la hora actual, las horas más baratas del día, un gráfico de precios de hoy y de
mañana, disparadores de escena para poner en marcha sus aparatos cuando la electricidad es
más barata, y un contrato de energía que calcula el coste del consumo de su contador.

Esta integración no tiene relación con smartENERGY. Lee la API pública de precios de
smartENERGY, probada contra la API real, pero se ha desarrollado sin contrato smartENERGY:
sus comentarios son bienvenidos.

## Presentación

smartENERGY publica, sin cuenta ni clave, los precios de su tarifa smartCONTROL: el **precio
day-ahead de EPEX Spot Austria, hora por hora, con el 20 % de IVA**. La integración añade por
defecto la **tarifa de gestión** de smartCONTROL (1,44 ct/kWh con IVA): el precio actual es
el que smartENERGY muestra en su web y factura por kWh. El precio de mercado puro (sin IVA)
de la hora actual sigue disponible en su propia función.

Los precios de mañana se publican por la tarde. Todas las horas se muestran en hora de Viena,
y un día va de medianoche a medianoche en esa hora, sea cual sea la zona horaria de su
Gladys.

**¿smartENERGY o aWATTar?** Ambas siguen el mismo mercado EPEX Spot Austria. La integración
aWATTar calcula la tarifa aWATTar HOURLY (mercado + 1,5 ct neto, luego IVA); esta calcula
smartCONTROL (mercado + 1,20 ct neto de tarifa de gestión, luego IVA), a partir de los
precios que publica la propia smartENERGY. Elija la de su proveedor.

## Requisitos

- Gladys Assistant 5.3.0 o posterior.
- Acceso a internet desde Gladys a `apis.smartenergy.at`.
- Nada más: ni cuenta, ni clave de API, ni hardware.

## Instalación

1. En Gladys, abra **Integraciones → Instalar desde GitHub** e introduzca
   `https://github.com/guim31/gladys-smartenergy`.
2. Abra la integración, revise los campos y guarde.
3. Abra la pestaña **Descubrir** y añada el dispositivo **smartENERGY smartCONTROL**.
4. En un panel, añada el widget **Precios de la luz**.
5. Si lo desea, cree en su contador eléctrico un contrato de energía **smartENERGY
   smartCONTROL** (vea _Contrato de energía_).

## Configuración

| Campo                                  | Por defecto | Función                                                                |
| -------------------------------------- | ----------- | ---------------------------------------------------------------------- |
| Incluir el IVA                         | Sí          | Precios con el IVA austriaco (20 %), como los muestra smartENERGY      |
| Recargo (ct/kWh, IVA incluido)         | 1,44        | Se suma a cada hora. Vacío: la tarifa de gestión de smartCONTROL, 1,44 |
| Idioma de los nombres de las funciones | Francés     | Se usa al añadir el dispositivo: los nombres ya no cambian después     |

Los decimales aceptan punto o coma (`1,44`). Un valor ilegible vuelve a 1,44. Para ver su
**precio completo por kWh**, añada al recargo sus peajes de red, cargos e impuestos por kWh
(con IVA).

El botón **Consultar los precios ahora** consulta smartENERGY al momento y muestra lo que
publica para hoy y mañana: útil para comprobar la conexión.

## Fórmula del precio

Para cada hora:

`precio = precio de la API + recargo` (con IVA), dividido por 1,2 cuando se excluye el IVA.

- El precio de la API es el precio EPEX Spot AT con el 20 % de IVA, comprobado el 8 de
  diciembre de 2026 a las 9:00: mercado 31,106 ct, API 37,327 ct (× 1,2), web de smartENERGY
  38,77 ct (+ 1,44 ct de tarifa de gestión).
- Tarifa smartCONTROL (diciembre de 2026): precio de la energía EPEX Spot AT, tarifa de
  gestión 1,20 ct/kWh neto (1,44 con IVA), cuota mensual 2,49 € neto (2,99 € con IVA).
- No incluido: la cuota mensual, los peajes de red y los cargos.

## El dispositivo smartENERGY

Un dispositivo, de solo lectura, actualizado por la propia integración cada minuto (los
precios se leen de smartENERGY una vez por hora).

| Función                               | Tipo     | Valor                                                                         |
| ------------------------------------- | -------- | ----------------------------------------------------------------------------- |
| Precio actual (€/kWh)                 | Precio   | Precio smartCONTROL de la hora actual                                         |
| Precio próxima hora (€/kWh)           | Precio   | Precio de la hora siguiente (después de las 23:00, una vez conocido mañana)   |
| Precio medio de hoy (€/kWh)           | Precio   | Media de las horas del día                                                    |
| Precio mínimo de hoy (€/kWh)          | Precio   | Hora más barata del día                                                       |
| Precio máximo de hoy (€/kWh)          | Precio   | Hora más cara del día                                                         |
| Hora más barata de hoy                | Texto    | Inicio de la hora más barata, `HH:MM`                                         |
| Hora más cara de hoy                  | Texto    | Inicio de la hora más cara, `HH:MM`                                           |
| Rango de la hora (1 = más barata)     | Contador | Rango de la hora actual en el día, de 1 a 24 (23 o 25 en los cambios de hora) |
| Precio de mercado actual (€/kWh neto) | Precio   | Precio EPEX Spot AT de la hora actual, sin IVA ni tarifa                      |

Gladys no tiene unidad €/kWh: los precios se muestran en euros, el nombre dice por qué.
Cuando una función es la única de su tipo en el dispositivo, el panel muestra la etiqueta
genérica del tipo («Contador (entero)») en lugar de su nombre.

## Widget del panel

**Precios de la luz** muestra el precio mostrado (con o sin IVA), tres mosaicos (ahora,
próxima hora, media de hoy), el gráfico de hoy y de mañana con la hora más barata y la más
cara de cada día y una línea en la hora actual, luego la hora más barata de hoy y de mañana,
la media de mañana y el precio de mercado de la hora actual. Mientras los precios de mañana
no se publiquen, lo indica.

## Contrato de energía

La integración alimenta un calendario de precios, `smartenergy-smartcontrol` (por cuartos de
hora, el precio de la API con IVA), y aporta una plantilla de contrato, **smartENERGY
smartCONTROL**. En su contador eléctrico en Gladys, cree un contrato a partir de esta
plantilla: Gladys calcula entonces el coste de su consumo con el precio de cada hora, más la
tarifa de gestión (0,0144 €/kWh por defecto) y la cuota mensual (2,99 € por defecto), ambas
modificables. Los ajustes del dispositivo (IVA, recargo) no se aplican al contrato: usa el
precio con IVA del calendario más las tarifas de la plantilla.

Una hora sin precio conocido (integración detenida varios días) se calcula con el precio de
reserva del contrato (0,30 €/kWh por defecto, con IVA, sin la tarifa de gestión).

## Disparadores de escena

Tres disparadores, en el editor de escenas bajo **smartENERGY**. Comparan los precios de la
configuración (precio smartCONTROL, con o sin IVA).

### Empiezan las horas más baratas del día

Se dispara una vez al día, al inicio del tramo de horas consecutivas más barato del día.
Elija la duración del tramo: de 1 a 6 u 8 horas (1 hora es la hora más barata del día).
Variables: precio medio del tramo, hora de inicio y de fin.

### Empieza una de las horas más baratas

Se dispara al inicio de cada una de las N horas más baratas del día, consecutivas o no. Elija
N: de 1 a 6, 8, 10 o 12. Variables: precio de la hora, su rango, hora de inicio y de fin.

### El precio baja de un umbral

Se dispara al inicio de una hora cuyo precio está por debajo del umbral cuando la hora
anterior no lo estaba: una vez por tramo barato. Elija el umbral: de 0 ct/kWh (el precio
configurado, recargo incluido, por debajo de cero) a 50 ct/kWh de 5 en 5. Variables: precio de la hora, hora de inicio y fin del
tramo barato según los precios conocidos. A diferencia de una condición sobre la función
**Precio actual**, indica cuánto dura el tramo y funciona sin el dispositivo.

Todos los disparadores se activan al inicio de la hora, con 10 minutos de retraso como máximo
(reinicio de Gladys o de la integración): una hora que empezó hace más tiempo no dispara
nada.

## Ejemplos de escenas

- **Lavavajillas en las 3 horas más baratas**: disparador _Empiezan las horas más baratas del
  día_, 3 horas → encender el enchufe del lavavajillas.
- **Termo eléctrico en las 4 horas más baratas**: disparador _Empieza una de las horas más
  baratas_, 4 → encender el termo; una segunda escena sobre _Rango de la hora_ mayor que 4 →
  apagarlo.
- **Noche barata**: disparador _El precio baja de un umbral_, 20 ct/kWh → poner en marcha el
  cargador del coche y enviar «Electricidad por debajo de 20 ct hasta {end_time}».

## Actualización y uso de la API

smartENERGY no indica ninguna cuota para su API gratuita. La integración se mantiene ligera:

- una petición por hora, para hoy y mañana juntos;
- desde las 13:00, de nuevo cada 15 minutos hasta que se publiquen los precios de mañana,
  luego cada hora otra vez (unas 60 peticiones al día en el peor caso);
- tras un fallo, nuevos intentos a los 5, 10, 20, 40 y luego 60 minutos; mientras tanto se
  siguen usando los últimos precios conocidos (los precios se conocen con un día de
  antelación).

Los estados solo se publican cuando cambian, más un recordatorio cada 6 horas.

## Solución de problemas

- **«No se puede acceder a smartENERGY»** en la pantalla de configuración: Gladys no tiene
  acceso a internet, o smartENERGY no funciona. Se siguen usando los últimos precios
  conocidos; pulse **Consultar los precios ahora** para volver a intentarlo.
- **«aún no publica ningún precio para hoy»**: smartENERGY respondió sin precios para el día,
  un incidente de publicación. La integración vuelve a intentarlo cada 15 minutos.
- **Ningún valor en el dispositivo**: añada primero el dispositivo desde la pestaña
  Descubrir; sus valores llegan al momento.
- **El contrato muestra precios de reserva**: la integración estaba detenida cuando se
  publicaron esas horas; la API solo sirve hoy y mañana, las horas pasadas no pueden volver a
  leerse.
- **Registros de depuración**: defina `LOG_LEVEL=debug` en el contenedor para ver cada
  actualización.

## Limitaciones

- Desarrollada sin contrato smartENERGY: la fórmula sigue lo que publica smartENERGY, no una
  factura. Compárela con su factura y ajuste los campos.
- Precios horarios, como los factura smartCONTROL. La API envía cuartos de hora (iguales
  dentro de una hora hoy); si fueran distintos, el dispositivo y los disparadores usarían su
  media horaria, el calendario de energía conserva cada cuarto de hora.
- Sin inicio de sesión: ni consumo procedente de smartENERGY, ni precios personales.
- Los disparadores solo miran el día actual: un tramo más barato nunca cruza la medianoche.
- El día del cambio a la hora de invierno, las 02:00 aparecen dos veces en las horas mostradas.
- Una bajada a medianoche solo se detecta si la integración funcionaba antes de medianoche
  (la API no sirve ningún día pasado).
- Solo lectura: la integración no controla nada por sí misma.
- Los nombres de las funciones se fijan al añadir el dispositivo; cambiar el idioma después
  no los renombra.
