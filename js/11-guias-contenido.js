'use strict';
// =========================================================================
// MÓDULOS DE GUÍAS DE APRENDIZAJE — contenido
// Programa Técnico en Integración de Operaciones Logísticas (SENA, 137136).
// Cada guía: temas, conceptos clave, una práctica interactiva y una evaluación.
// El instructor habilita las guías por ficha (ficha.guias = ['g00', 'g03', ...]).
// Tipos de práctica: costos | clasificar | cubicaje | calculo
// =========================================================================
const GUIAS = [
  {
    id: 'g00', num: '00', icon: '🧭', titulo: 'Introducción a la logística',
    fase: 'Análisis · Contextualizar la actividad logística',
    resumen: 'La logística hace que los productos y la información lleguen al lugar correcto, en el momento oportuno y en las condiciones adecuadas. En esta guía conoces su historia, la cadena de suministro, los tipos de carga, los modos de transporte, las áreas de un CEDI y los costos logísticos.',
    temas: ['Historia y evolución de la logística', 'Cadena de suministro y sus actores (proveedor, fabricante, distribuidor, cliente)', 'Tipo y naturaleza de la carga; empaque y embalaje', 'Modos y medios de transporte de mercancías', 'Áreas de un CEDI: recibo, almacenamiento, alistamiento y despacho', 'Costos logísticos: transporte, almacenamiento, inventario y administración'],
    conceptos: [
      ['Logística', 'Planear, ejecutar y controlar el flujo de mercancías e información desde el origen hasta el consumidor, al menor costo y con el servicio esperado.'],
      ['Cadena de suministro', 'Red de empresas (proveedores, fabricantes, distribuidores, minoristas) que participan en llevar un producto hasta el cliente final.'],
      ['CEDI', 'Centro de Distribución: instalación donde se recibe, almacena, alista y despacha mercancía hacia los puntos de venta o clientes.'],
      ['Carga general', 'Mercancía que se maneja en unidades (cajas, bultos, pallets) y no necesita condiciones especiales de conservación.'],
      ['Carga perecedera', 'Mercancía que se deteriora con el tiempo o la temperatura (alimentos, medicamentos) y exige cadena de frío.'],
      ['Costo logístico', 'Todo lo que la empresa gasta para mover y guardar mercancía: transporte, bodega, inventario inmovilizado, empaque, seguros y administración.']
    ],
    practica: {
      tipo: 'costos', titulo: 'El semáforo de decisiones',
      enunciado: 'Debes despachar 100 cajas delicadas de Bogotá a Medellín con un presupuesto máximo de $1.000.000. Elige una opción en cada decisión. La mercancía debe llegar completa y sin daños.',
      presupuesto: 1000000,
      decisiones: [
        { nombre: 'Transporte', opciones: [['Camión dedicado de la empresa', 450000, 0], ['Transportadora de carga compartida', 380000, 0], ['Mensajería urgente por paquetes', 620000, 0]] },
        { nombre: 'Embalaje', opciones: [['Caja de cartón sencilla', 80000, 2], ['Caja + esquineros + película stretch', 180000, 0], ['Caja doble pared + espuma + stretch', 300000, 0]] },
        { nombre: 'Seguro de la carga', opciones: [['Sin seguro', 0, 1], ['Póliza básica', 60000, 0], ['Póliza todo riesgo', 140000, 0]] },
        { nombre: 'Ruta', opciones: [['Ruta directa (más peajes)', 150000, 0], ['Ruta alterna (+1 día, menos peajes)', 90000, 0]] }
      ],
      riesgos: ['', 'Sin seguro, un siniestro lo pierde todo: el riesgo no se elimina, solo se traslada al dueño de la carga.', 'Una caja sencilla no protege mercancía delicada: el ahorro en embalaje se paga en devoluciones.']
    },
    quiz: [
      ['¿Cuál es el objetivo principal de la logística?', ['Vender más productos', 'Que el producto correcto llegue al lugar y momento correctos, en buenas condiciones y al menor costo', 'Tener la bodega llena', 'Contratar más transporte'], 1],
      ['¿Qué área del CEDI verifica que lo que llega coincida con la orden de compra?', ['Despacho', 'Alistamiento', 'Recibo', 'Facturación'], 2],
      ['Un camión, un avión y un buque son…', ['Modos de transporte', 'Medios de transporte', 'Tipos de carga', 'Empaques'], 1],
      ['Carretero, aéreo, marítimo y férreo son…', ['Medios de transporte', 'Modos de transporte', 'Operadores logísticos', 'Documentos de carga'], 1],
      ['¿Cuál de estos es un costo logístico de inventario?', ['El dinero inmovilizado en mercancía guardada', 'El salario del vendedor', 'La publicidad', 'El arriendo de la oficina comercial'], 0],
      ['Las vacunas y los lácteos se consideran carga…', ['General', 'A granel', 'Perecedera (requiere cadena de frío)', 'Peligrosa'], 2]
    ],
    cedi: 'Recorre tu bodega 3D e identifica las áreas de recibo, almacenamiento, alistamiento y despacho. Al ejecutar órdenes, el vehículo que eliges también es una decisión de costo.'
  },
  {
    id: 'g01', num: '01', icon: '🤝', titulo: 'Servicio al cliente en las empresas logísticas',
    fase: 'Análisis · Caracterizar la formalidad del servicio al cliente',
    resumen: 'El servicio al cliente es la cara de la operación logística: un pedido que llega tarde, incompleto o dañado se convierte en una queja. Aquí trabajas los tipos de cliente, la misión y la visión, los protocolos de atención, la comunicación y el manejo de PQRS.',
    temas: ['Tipos de empresa, misión y visión', 'Tipos de cliente (interno, externo, difícil, indeciso…)', 'Características del servicio al cliente en logística', 'Protocolos de atención presencial y telefónica (call center)', 'Habilidades de comunicación: escucha activa, empatía, asertividad', 'Peticiones, quejas, reclamos y sugerencias (PQRS)'],
    conceptos: [
      ['Cliente interno', 'Persona o área de la misma empresa que recibe el resultado de tu trabajo (por ejemplo, despacho es cliente de alistamiento).'],
      ['Cliente externo', 'Quien compra o recibe el producto o servicio y paga por él.'],
      ['Petición', 'Solicitud respetuosa de información, de un documento o de un servicio.'],
      ['Queja', 'Inconformidad con la conducta o la atención de una persona de la empresa.'],
      ['Reclamo', 'Inconformidad porque el producto o servicio no se entregó como se prometió (tarde, incompleto, dañado).'],
      ['Sugerencia', 'Propuesta del cliente para mejorar un proceso o servicio.']
    ],
    practica: {
      tipo: 'clasificar', titulo: 'Clasifica las PQRS que llegaron al CEDI',
      enunciado: 'Lee cada mensaje de un cliente y elige qué tipo de PQRS es.',
      categorias: ['Petición', 'Queja', 'Reclamo', 'Sugerencia'],
      items: [
        ['Necesito copia de la factura del pedido 4581 para mi contabilidad.', 0],
        ['El auxiliar que me atendió en la bodega fue grosero y no me dejó explicar.', 1],
        ['Pedí 20 cajas y llegaron 17; además dos venían aplastadas.', 2],
        ['Sería útil que me avisaran por mensaje cuando el camión salga del CEDI.', 3],
        ['El pedido debía llegar el martes y hoy es viernes; no ha llegado.', 2],
        ['¿Me pueden enviar el certificado de calidad del producto?', 0],
        ['El conductor me habló de mala manera cuando le pedí que esperara.', 1],
        ['Propongo que los pedidos pequeños se entreguen en la tarde.', 3]
      ]
    },
    quiz: [
      ['Un cliente escribe: "mi pedido llegó con 3 unidades menos". Es un…', ['Petición', 'Reclamo', 'Sugerencia', 'Felicitación'], 1],
      ['¿Qué habilidad consiste en prestar total atención y confirmar lo que el cliente dijo?', ['Escucha activa', 'Persuasión', 'Negociación', 'Improvisación'], 0],
      ['El área de despacho que recibe los pedidos alistados es un cliente…', ['Externo', 'Interno', 'Potencial', 'Indeciso'], 1],
      ['La misión de una empresa describe…', ['Lo que quiere llegar a ser en el futuro', 'Su razón de ser: qué hace, para quién y cómo', 'Sus estados financieros', 'Su organigrama'], 1],
      ['En un protocolo de atención telefónica, lo primero es…', ['Pedir el número de cédula', 'Saludar, presentarse e identificar la empresa', 'Transferir la llamada', 'Ofrecer un descuento'], 1],
      ['Cumplir lo prometido (cantidad, tiempo y estado) mide principalmente…', ['La publicidad', 'La calidad del servicio logístico', 'El salario del personal', 'El tamaño de la bodega'], 1]
    ],
    cedi: 'En tu CEDI, cada orden que completas a tiempo y sin errores es un cliente bien atendido; una orden vencida es un reclamo seguro.'
  },
  {
    id: 'g02', num: '02', icon: '🚜', titulo: 'Equipos de manutención y pallets',
    fase: 'Planeación · Prepara áreas',
    resumen: 'Los equipos de manutención mueven la mercancía dentro de la bodega de forma segura y eficiente. Conoces los equipos, su uso y mantenimiento, los tipos de pallet y la ergonomía para prevenir lesiones.',
    temas: ['Equipos de manutención: manuales, eléctricos y automáticos', 'Normatividad, inspección preoperacional y mantenimiento', 'Pallets o estibas: americano y europeo, materiales y usos', 'Unidad de carga y sistemas de almacenaje', 'Ergonomía y levantamiento seguro de cargas'],
    conceptos: [
      ['Transpaleta (estibador)', 'Equipo manual o eléctrico que levanta el pallet unos centímetros para moverlo a nivel del piso.'],
      ['Montacargas contrabalanceado', 'Vehículo con horquillas y contrapeso trasero para levantar y apilar pallets en altura; requiere operador certificado.'],
      ['Montacargas retráctil (reach)', 'Montacargas de pasillo angosto que extiende el mástil para ubicar pallets en estanterías altas.'],
      ['Pallet americano', 'Estiba de 1,20 × 1,00 m, la más usada en Colombia y América.'],
      ['Europalet', 'Estiba de 1,20 × 0,80 m, estándar en Europa.'],
      ['Inspección preoperacional', 'Revisión diaria del equipo (frenos, horquillas, batería, pito, luces) antes de usarlo.']
    ],
    practica: {
      tipo: 'clasificar', titulo: '¿Qué equipo usarías?',
      enunciado: 'Elige el equipo de manutención más adecuado para cada situación del CEDI.',
      categorias: ['Transpaleta', 'Montacargas contrabalanceado', 'Montacargas retráctil', 'Carretilla de mano (zorra)', 'Banda transportadora'],
      items: [
        ['Mover un pallet del muelle al área de alistamiento, a nivel del piso.', 0],
        ['Descargar pallets de un camión en el patio y apilarlos a 3 m.', 1],
        ['Ubicar un pallet en el cuarto nivel de una estantería de pasillo angosto.', 2],
        ['Llevar 4 cajas sueltas de 15 kg hasta el mostrador.', 3],
        ['Mover cientos de cajas por hora del alistamiento al despacho.', 4],
        ['Acomodar un pallet dentro del camión, sobre la plataforma del vehículo.', 0],
        ['Cargar pallets pesados en el patio exterior con piso irregular.', 1]
      ]
    },
    quiz: [
      ['¿Qué medidas tiene el pallet americano?', ['1,20 × 0,80 m', '1,20 × 1,00 m', '1,00 × 1,00 m', '1,40 × 1,10 m'], 1],
      ['Antes de operar un montacargas cada turno se debe…', ['Lavarlo', 'Hacer la inspección preoperacional', 'Cargar la batería al 50 %', 'Quitar el pito'], 1],
      ['Para levantar una caja del piso correctamente…', ['Doblas la espalda con piernas rectas', 'Doblas las rodillas, espalda recta y carga cerca del cuerpo', 'La levantas girando el tronco', 'La arrastras con un pie'], 1],
      ['El montacargas retráctil es ideal para…', ['Patios con barro', 'Pasillos angostos y estanterías altas', 'Mover cajas sueltas', 'Transportar personas'], 1],
      ['La unidad de carga es…', ['Un camión', 'Varios productos agrupados en una sola unidad que se maneja de una vez (ej. pallet)', 'La factura', 'Un tipo de estantería'], 1],
      ['El elemento que evita que un montacargas se voltee hacia adelante es…', ['El contrapeso', 'El pito', 'La silla', 'El espejo'], 0]
    ],
    zona: 'handling_room',
    cedi: 'Al habilitar esta guía se activa el Cuarto de Equipos de Manutención en la bodega 3D de cada aprendiz de la ficha.'
  },
  {
    id: 'g03', num: '03', icon: '❄️', titulo: 'Recursos de la cadena de frío',
    fase: 'Planeación · Inspeccionar recursos de la actividad',
    resumen: 'Los productos perecederos solo conservan su calidad si la temperatura se mantiene en el rango correcto desde que se producen hasta que se consumen. Estudias los productos que requieren cadena de frío, el control y registro de temperatura, el cuarto frío y la seguridad del personal.',
    temas: ['Productos que requieren cadena de frío', 'Control, medición y registro de temperatura (mínima y máxima)', 'Cuarto frío: componentes, distribución y mantenimiento', 'Empaque, embalaje y transporte refrigerado', 'Exposición a temperaturas extremas y EPP', 'Acciones correctivas ante una ruptura de la cadena de frío'],
    conceptos: [
      ['Cadena de frío', 'Serie de procesos de almacenamiento y transporte que mantienen un producto dentro de su rango de temperatura sin interrupciones.'],
      ['Refrigerado', 'Producto que se conserva normalmente entre 2 °C y 8 °C (lácteos, carnes frescas, muchos medicamentos).'],
      ['Congelado', 'Producto que se conserva a −18 °C o menos (helados, carnes y pescados congelados).'],
      ['Ruptura de la cadena de frío', 'Cuando el producto sale de su rango de temperatura; puede perder calidad o volverse peligroso.'],
      ['Datalogger', 'Registrador electrónico que guarda la temperatura en el tiempo para demostrar que se respetó el rango.'],
      ['Formato de control de temperatura', 'Registro por turno de la temperatura mínima y máxima, la hora, el responsable y la acción tomada.']
    ],
    practica: {
      tipo: 'clasificar', titulo: 'El turno del cuarto frío',
      enunciado: 'Revisa cada lectura del termómetro y decide si está conforme o si hay que aplicar una acción correctiva.',
      categorias: ['Conforme', 'Acción correctiva'],
      items: [
        ['Cuarto de lácteos (2 a 8 °C) marca 5 °C.', 0],
        ['Cuarto de congelados (−18 °C o menos) marca −12 °C.', 1],
        ['Cuarto de carnes frescas (0 a 4 °C) marca 9 °C.', 1],
        ['Cuarto de congelados marca −21 °C.', 0],
        ['Vacunas (2 a 8 °C) marcan 1 °C durante una hora.', 1],
        ['Frutas y verduras (8 a 12 °C) marcan 10 °C.', 0],
        ['La puerta del cuarto frío quedó abierta 20 minutos y la temperatura subió.', 1]
      ]
    },
    quiz: [
      ['¿A qué temperatura se conservan los productos congelados?', ['Entre 2 y 8 °C', 'A −18 °C o menos', 'A temperatura ambiente', 'Entre 10 y 15 °C'], 1],
      ['Si un producto refrigerado se registra a 12 °C, debes…', ['Ignorarlo si se ve bien', 'Registrar la novedad, aislar el producto y aplicar la acción correctiva', 'Pasarlo al congelador', 'Despacharlo rápido'], 1],
      ['¿Qué equipo registra automáticamente la temperatura en el tiempo?', ['Datalogger', 'Transpaleta', 'Código de barras', 'Báscula'], 0],
      ['Para entrar a un cuarto frío, el EPP mínimo incluye…', ['Gorra y sandalias', 'Chaqueta térmica, guantes y calzado de seguridad', 'Solo tapabocas', 'Ninguno'], 1],
      ['En el cuarto frío, los productos que vencen primero salen primero. Esto se llama…', ['LIFO', 'FEFO', 'Cross-docking', 'Picking por lotes'], 1],
      ['La puerta del cuarto frío debe permanecer…', ['Abierta para ventilar', 'Cerrada; se abre solo el tiempo necesario', 'Abierta en las mañanas', 'Sin importancia'], 1]
    ],
    zona: 'cold_room',
    cedi: 'Al habilitar esta guía se activa el Cuarto Frío con control de EPP en la bodega 3D de cada aprendiz de la ficha.'
  },
  {
    id: 'g04', num: '04', icon: '📦', titulo: 'Empaque, embalaje y unitarización de la mercancía',
    fase: 'Ejecución · Entregar la carga',
    resumen: 'Agrupar correctamente la mercancía protege el producto y aprovecha el espacio. Diferencias empaque, embalaje y unidad de carga, y calculas cuántas cajas caben en un pallet (paletización y cubicaje).',
    temas: ['Empaque primario, secundario y terciario', 'Embalaje y unidad de carga', 'Unitarización, paletización y contenedorización', 'Cálculo de cajas por tendido y número de tendidos', 'Marcado, rotulado y pictogramas de manipulación', 'Calculadoras de carga y configuradores de pallets'],
    conceptos: [
      ['Empaque', 'Envoltura que está en contacto con el producto y lo presenta al consumidor (ej. la botella).'],
      ['Embalaje', 'Protección exterior que agrupa varios empaques para transportarlos (ej. la caja de cartón con 24 botellas).'],
      ['Unitarización', 'Agrupar varias unidades en una sola unidad de carga para manipularla de una vez.'],
      ['Paletización', 'Unitarizar cajas sobre un pallet, organizadas por tendidos (capas).'],
      ['Tendido', 'Cada capa de cajas sobre el pallet. Cajas totales = cajas por tendido × número de tendidos.'],
      ['Cubicaje', 'Calcular cuántas unidades caben en un espacio (pallet, camión, contenedor) según sus medidas.']
    ],
    practica: {
      tipo: 'cubicaje', titulo: 'Arma el pallet',
      contenedor: 'pallet'
    },
    quiz: [
      ['La caja de cartón que agrupa 24 botellas es el…', ['Empaque primario', 'Embalaje', 'Producto', 'Rótulo'], 1],
      ['Si caben 8 cajas por tendido y 5 tendidos, el pallet lleva…', ['13 cajas', '40 cajas', '35 cajas', '85 cajas'], 1],
      ['Al calcular la altura de la carga en un pallet, se debe restar…', ['El peso de las cajas', 'La altura del propio pallet', 'El ancho del camión', 'Nada'], 1],
      ['El pictograma de una copa rota significa…', ['Producto para bebidas', 'Frágil, manipular con cuidado', 'Mantener seco', 'Este lado arriba'], 1],
      ['Agrupar carga en contenedores para transporte se llama…', ['Contenedorización', 'Picking', 'Recibo', 'Cross-docking'], 0],
      ['Rotar la caja sobre el pallet sirve para…', ['Que se vea mejor', 'Aprovechar mejor el área del tendido', 'Pesar menos', 'Nada'], 1]
    ],
    cedi: 'En tu bodega 3D cada posición de estantería recibe pallets: piensa cuántas cajas de tus productos caben en cada uno.'
  },
  {
    id: 'g05', num: '05', icon: '📥', titulo: 'Recibo e inspección de mercancías',
    fase: 'Ejecución · Recibir y almacenar la carga',
    resumen: 'El recibo es la puerta de entrada al CEDI: lo que no se revisa al llegar se convierte en faltantes, averías o productos vencidos en la bodega. Aprendes el ciclo de compra, los documentos, la inspección física y el registro en el sistema de inventario.',
    temas: ['Ciclo de compra y documentos: orden de compra, remisión y factura', 'Tipo y naturaleza de la carga recibida', 'Inspección: cantidad, calidad, empaque, vencimiento y temperatura', 'Novedades: faltantes, sobrantes, averías y rechazos', 'Registro de mercancía en el sistema de inventario', 'Recibo automatizado y EPP en el muelle'],
    conceptos: [
      ['Orden de compra', 'Documento que la empresa envía al proveedor con los productos, cantidades, precios y fecha de entrega pactados.'],
      ['Remisión', 'Documento que acompaña la mercancía y detalla lo que el proveedor está entregando.'],
      ['Cotejo', 'Comparar la orden de compra, la remisión y lo que físicamente llegó.'],
      ['Novedad', 'Diferencia encontrada en el recibo (faltante, sobrante, avería, producto vencido) que se registra y se informa.'],
      ['Rechazo', 'Devolver al proveedor mercancía que no cumple (vencida, contaminada, fuera de temperatura, no pedida).'],
      ['Ingreso al sistema', 'Registrar en el inventario lo recibido para que exista disponible para la venta.']
    ],
    practica: {
      tipo: 'clasificar', titulo: '¿Recibes, recibes con novedad o rechazas?',
      enunciado: 'Llega un camión al muelle. Decide qué hacer en cada caso.',
      categorias: ['Recibir conforme', 'Recibir con novedad', 'Rechazar'],
      items: [
        ['La cantidad, el lote y el estado coinciden con la orden de compra.', 0],
        ['Faltan 2 cajas de 50; las demás están en buen estado.', 1],
        ['El yogur llega a 14 °C cuando su rango es de 2 a 8 °C.', 2],
        ['El producto vence la próxima semana y la política exige mínimo 60 días.', 2],
        ['Una caja trae el cartón húmedo pero el producto interno está intacto.', 1],
        ['Llegan 30 bultos de un producto que nunca se pidió.', 2],
        ['Remisión, factura y conteo físico coinciden y la temperatura está en rango.', 0]
      ]
    },
    quiz: [
      ['¿Qué documento se compara contra lo que llega para saber si es lo pedido?', ['La orden de compra', 'El manifiesto de carga', 'El recibo de nómina', 'El catálogo'], 0],
      ['Una diferencia en cantidad encontrada al recibir se registra como…', ['Novedad', 'Venta', 'Picking', 'Despacho'], 0],
      ['¿Qué se revisa en productos perecederos además de la cantidad?', ['Color del camión', 'Fecha de vencimiento y temperatura', 'Nombre del conductor', 'Marca del pallet'], 1],
      ['Después de inspeccionar y aceptar la mercancía, se debe…', ['Despacharla de inmediato', 'Registrarla en el sistema de inventario y ubicarla', 'Botar los documentos', 'Esperar una semana'], 1],
      ['Mercancía contaminada o fuera de temperatura se…', ['Recibe con descuento', 'Rechaza y se informa al proveedor', 'Guarda aparte sin registrar', 'Vende primero'], 1],
      ['En el muelle de recibo es obligatorio usar…', ['Sandalias', 'Elementos de protección personal (casco, botas, chaleco)', 'Audífonos', 'Ropa oscura'], 1]
    ],
    cedi: 'Las órdenes de Recepción de tu CEDI son este proceso: cuenta, verifica y ubica la mercancía antes de que venza el tiempo.'
  },
  {
    id: 'g06', num: '06', icon: '🛒', titulo: 'Alistamiento de pedidos',
    fase: 'Ejecución · Entregar y recibir la carga',
    resumen: 'El alistamiento (picking) prepara exactamente lo que el cliente pidió. De su exactitud y velocidad depende la imagen de la empresa. Estudias los métodos de picking, el packing, el marcado y rotulado y los indicadores de exactitud.',
    temas: ['Proceso de alistamiento: orden, recorrido, extracción, verificación', 'Métodos de picking: por pedido, por lotes, por zonas, por oleadas', 'Packing: empacar, proteger y rotular el pedido', 'Tecnologías: código de barras, RFID, voice y pick-to-light', 'Rotación FIFO y FEFO', 'Exactitud y productividad del picking'],
    conceptos: [
      ['Picking', 'Extraer de su ubicación los productos que componen un pedido.'],
      ['Packing', 'Empacar, proteger y rotular el pedido ya alistado para su despacho.'],
      ['Picking por lotes', 'Alistar varios pedidos a la vez juntando los productos repetidos y separándolos después.'],
      ['FIFO', 'Primero en entrar, primero en salir.'],
      ['FEFO', 'Primero en vencer, primero en salir; se usa con perecederos.'],
      ['Exactitud de picking', '(Líneas alistadas sin error ÷ líneas totales) × 100.']
    ],
    practica: { tipo: 'calculo', titulo: 'Indicadores del alistamiento', set: 'picking' },
    quiz: [
      ['Alistar varios pedidos al mismo tiempo agrupando productos iguales es picking…', ['Por pedido', 'Por lotes', 'Inverso', 'Manual'], 1],
      ['Con productos perecederos se debe aplicar…', ['LIFO', 'FEFO', 'Aleatorio', 'El más cercano'], 1],
      ['Si de 200 líneas alistadas 190 estaban correctas, la exactitud es…', ['90 %', '95 %', '98 %', '10 %'], 1],
      ['El packing consiste en…', ['Recibir del proveedor', 'Empacar, proteger y rotular el pedido alistado', 'Inventariar la bodega', 'Facturar'], 1],
      ['El código de barras en el picking sirve para…', ['Decorar la caja', 'Verificar que se toma el producto correcto', 'Calcular la nómina', 'Pesar el producto'], 1],
      ['Un error de picking normalmente termina en…', ['Un cliente satisfecho', 'Una devolución o reclamo', 'Más ventas', 'Nada'], 1]
    ],
    cedi: 'En las órdenes de Despacho de tu CEDI recorres la bodega para alistar cada línea del pedido: la exactitud y el tiempo afectan tu nota.'
  },
  {
    id: 'g07', num: '07', icon: '🚛', titulo: 'Consolidación y unitarización de la carga',
    fase: 'Ejecución · Entregar la carga',
    resumen: 'Consolidar es juntar carga de varios pedidos o clientes para aprovechar al máximo el vehículo o el contenedor. Calculas la ocupación de un camión con carga suelta y paletizada, y conoces los tipos de contenedor.',
    temas: ['Agrupación de mercancía según tipo y naturaleza de la carga', 'Consolidación y desconsolidación', 'Contenedores: 20 pies, 40 pies, refrigerado (reefer), open top', 'Cubicaje de vehículos con carga suelta y paletizada', 'Peso máximo vs. volumen máximo', 'Calculadoras de carga'],
    conceptos: [
      ['Consolidación', 'Agrupar carga de varios remitentes o pedidos en una sola unidad de transporte.'],
      ['Desconsolidación', 'Separar la carga consolidada al llegar a destino para entregarla a cada cliente.'],
      ['Contenedor de 20 pies', 'Unidad estándar (TEU) de aproximadamente 5,9 × 2,35 × 2,39 m interiores.'],
      ['Reefer', 'Contenedor refrigerado con equipo de frío propio para carga perecedera.'],
      ['Carga suelta', 'Bultos o cajas que se cargan uno a uno, sin unitarizar.'],
      ['Factor de ocupación', 'Porcentaje del volumen o del peso del vehículo que realmente se usa.']
    ],
    practica: { tipo: 'cubicaje', titulo: 'Carga el furgón', contenedor: 'furgon' },
    quiz: [
      ['Juntar en un solo camión pedidos de varios clientes es…', ['Consolidación', 'Picking', 'Recibo', 'Logística inversa'], 0],
      ['Un contenedor refrigerado se conoce como…', ['Open top', 'Reefer', 'Flat rack', 'Tanque'], 1],
      ['TEU es la unidad equivalente a un contenedor de…', ['10 pies', '20 pies', '40 pies', '45 pies'], 1],
      ['Un camión puede llenarse por volumen antes que por peso cuando la carga es…', ['Muy densa (hierro)', 'Liviana y voluminosa (espuma, icopor)', 'Líquida', 'Refrigerada'], 1],
      ['Separar la carga consolidada en destino se llama…', ['Desconsolidación', 'Paletización', 'Packing', 'Cubicaje'], 0],
      ['Si en el largo del furgón caben 10 cajas, en el ancho 6 y en el alto 5, la capacidad es…', ['21 cajas', '300 cajas', '60 cajas', '150 cajas'], 1]
    ],
    cedi: 'Cuando eliges el vehículo para una orden en tu CEDI, piensa si la carga cabe por volumen y por peso.'
  },
  {
    id: 'g08', num: '08', icon: '🚚', titulo: 'Despacho de mercancía',
    fase: 'Ejecución · Entregar la carga',
    resumen: 'El despacho asegura que el pedido salga del CEDI completo, documentado y bien cargado, y llegue al cliente por la mejor ruta. Estudias los roles del despacho, los documentos, los modos de transporte, la normatividad de carga por carretera y el ruteo.',
    temas: ['Roles en el despacho: auxiliar, verificador, conductor, cliente', 'Documentos: remisión, factura, manifiesto de carga, lista de empaque', 'Modos y medios de transporte', 'Normatividad del transporte de carga por carretera', 'Ruteo y distribución (problema del viajante)', 'Cargue y aseguramiento de la mercancía en el vehículo'],
    conceptos: [
      ['Remisión', 'Documento que acompaña la mercancía y que el cliente firma como constancia de entrega.'],
      ['Factura', 'Documento comercial y tributario que cobra la mercancía vendida.'],
      ['Manifiesto de carga', 'Documento obligatorio del transporte de carga por carretera en Colombia que ampara el viaje del vehículo.'],
      ['Lista de empaque', 'Detalle del contenido de cada bulto o pallet despachado (packing list).'],
      ['Ruteo', 'Definir el orden de visita a los clientes para recorrer la menor distancia o tiempo.'],
      ['Orden de cargue', 'Secuencia en que se sube la mercancía: lo que se entrega de último entra primero.'],
      ['Balance de la carga', 'Repartir el peso a lado y lado y ubicar el centro de gravedad cerca del centro de la plataforma, sin huecos que dejen correr las estibas al frenar.'],
      ['Peso bruto vehicular', 'Tara del vehículo más la carga. La Resolución 4100 de 2004 fija el máximo legal por configuración (C2: 17.000 kg; C3: 28.000 kg; 3S3: 52.000 kg).'],
      ['Revisión preoperacional', 'Antes de salir se verifica placa, SOAT, revisión técnico-mecánica, licencia de la categoría correcta (C2 o C3 para servicio público) y el equipo de carretera del art. 30 de la Ley 769 de 2002.'],
      ['Velocidad urbana', 'La Ley 2251 de 2022 fija 50 km/h en vías urbanas y 30 km/h en zonas escolares y residenciales.']
    ],
    practica: {
      tipo: 'clasificar', titulo: '¿Qué documento es?',
      enunciado: 'Asocia cada situación del despacho con el documento correcto.',
      categorias: ['Remisión', 'Factura', 'Manifiesto de carga', 'Lista de empaque'],
      items: [
        ['El cliente firma para dejar constancia de que recibió la mercancía.', 0],
        ['Le cobra al cliente el valor de la venta con el IVA.', 1],
        ['La policía de carreteras lo pide para verificar el viaje del camión.', 2],
        ['Detalla qué productos van dentro de cada pallet despachado.', 3],
        ['Ampara el transporte de carga por carretera de un vehículo contratado.', 2],
        ['El área contable lo necesita para registrar el ingreso por la venta.', 1],
        ['El cliente revisa contra él que cada caja traiga lo indicado.', 3]
      ]
    },
    quiz: [
      ['La mercancía que se entrega de última se carga…', ['De primera, al fondo del vehículo', 'De última, junto a la puerta', 'En la cabina', 'En cualquier lugar'], 0],
      ['El documento que ampara el viaje de un camión de carga en Colombia es…', ['La remisión', 'El manifiesto de carga', 'La cotización', 'La orden de compra'], 1],
      ['El ruteo busca…', ['Visitar clientes en orden alfabético', 'El orden de visita con menor distancia o tiempo', 'Usar más vehículos', 'Evitar entregas'], 1],
      ['Antes de cerrar el vehículo, el verificador debe…', ['Comparar lo cargado con la remisión y la lista de empaque', 'Firmar por el cliente', 'Retirar los sellos', 'Cambiar la ruta'], 0],
      ['Para asegurar la carga dentro del vehículo se usan…', ['Cintas de amarre, esquineros y película stretch', 'Solo cinta pegante', 'Nada si va lleno', 'Cajas vacías'], 0],
      ['El aéreo, el marítimo y el carretero son…', ['Medios', 'Modos de transporte', 'Documentos', 'Rutas'], 1]
    ],
    cedi: 'En las órdenes de Despacho de tu CEDI eliges el vehículo, planeas la ruta, acomodas cada estiba en el camión (LIFO, balance y peso legal), pasas la revisión preoperacional en portería y sales a la ciudad 3D a entregar respetando las normas de tránsito. En 🚚 Mi flota personalizas y legalizas tus camiones.'
  },
  {
    id: 'g09', num: '09', icon: '♻️', titulo: 'Logística inversa y producto no conforme',
    fase: 'Ejecución · Recibir la mercancía según procedimientos técnicos',
    resumen: 'La logística inversa gestiona el regreso de mercancía: devoluciones de clientes, productos no conformes, vencidos, envases y residuos. Aprendes a clasificar lo que regresa y decidir su destino aplicando buenas prácticas de almacenamiento.',
    temas: ['Concepto e importancia de la logística inversa', 'Devoluciones: causas, responsables y procedimiento', 'Producto no conforme: identificación, separación y tratamiento', 'Buenas prácticas de almacenamiento (BPA)', 'Destinos: reintegro, reproceso, reciclaje, devolución al proveedor, disposición final', 'Manipulación de alimentos e infestación'],
    conceptos: [
      ['Logística inversa', 'Flujo de mercancía desde el cliente de regreso hacia la empresa para recuperarla, repararla, reciclarla o desecharla correctamente.'],
      ['Devolución', 'Mercancía que el cliente regresa por error, daño, vencimiento o insatisfacción.'],
      ['Producto no conforme', 'Producto que no cumple una especificación (dañado, mal etiquetado, contaminado, vencido).'],
      ['Cuarentena', 'Zona separada e identificada donde se aísla el producto no conforme hasta decidir su destino.'],
      ['Reacondicionamiento', 'Reparar o reempacar un producto para devolverlo al inventario vendible.'],
      ['Disposición final', 'Destrucción o eliminación controlada del producto que no se puede recuperar, con soporte documental.']
    ],
    practica: {
      tipo: 'clasificar', titulo: '¿A dónde va lo que regresa?',
      enunciado: 'Decide el destino de cada producto que volvió al CEDI.',
      categorias: ['Reintegrar al inventario', 'Reacondicionar', 'Devolver al proveedor', 'Reciclar', 'Disposición final'],
      items: [
        ['Caja de zapatos devuelta sin abrir, en perfecto estado, por error del cliente.', 0],
        ['Zapatos en buen estado pero con la caja rota.', 1],
        ['Lote de suelas con defecto de fábrica detectado por el cliente.', 2],
        ['Pallets de madera y cartón de embalaje que regresan vacíos.', 3],
        ['Alimentos vencidos devueltos por un supermercado.', 4],
        ['Producto contaminado por una plaga en el punto de venta.', 4],
        ['Botellas de vidrio retornables vacías.', 3]
      ]
    },
    quiz: [
      ['La logística inversa se ocupa del flujo…', ['Del proveedor al cliente', 'Del cliente de regreso a la empresa', 'Solo del dinero', 'Del personal'], 1],
      ['El producto no conforme debe ubicarse en…', ['La zona de despacho', 'Una zona de cuarentena identificada', 'El pasillo', 'Junto al producto bueno'], 1],
      ['Un alimento vencido devuelto se envía a…', ['Reintegro al inventario', 'Disposición final controlada', 'Venta con descuento', 'Picking'], 1],
      ['Las BPA (buenas prácticas de almacenamiento) incluyen…', ['Almacenar productos sobre el piso', 'Orden, limpieza, control de plagas y separación de productos', 'Mezclar químicos con alimentos', 'No registrar devoluciones'], 1],
      ['¿Qué documento soporta que un producto se destruyó correctamente?', ['Acta de destrucción o disposición final', 'Factura de venta', 'Orden de compra', 'Remisión del proveedor'], 0],
      ['Un beneficio de la logística inversa es…', ['Aumentar los residuos', 'Recuperar valor y cuidar el ambiente', 'Eliminar el servicio al cliente', 'Evitar los inventarios'], 1]
    ],
    cedi: 'Identifica en tu bodega 3D un área para devoluciones y cuarentena, separada del producto disponible para la venta.'
  },
  {
    id: 'g10', num: '10', icon: '📊', titulo: 'Indicadores de la gestión logística',
    fase: 'Evaluación · Consolidar la operación logística',
    resumen: 'Lo que no se mide no se puede mejorar. Los indicadores (KPI) muestran qué tan cerca está el CEDI de sus objetivos en recibo, almacenamiento, alistamiento, despacho, transporte y servicio. Aprendes a calcularlos e interpretarlos.',
    temas: ['¿Qué es un indicador de gestión (KPI) y para qué sirve?', 'Indicadores de recibo y almacenamiento (utilización del espacio, exactitud de inventario)', 'Indicadores de inventario (rotación, días de inventario)', 'Indicadores de alistamiento y despacho (exactitud, entregas a tiempo)', 'Indicadores de servicio (pedidos perfectos, OTIF, devoluciones)', 'Tablero de control y mejora continua'],
    conceptos: [
      ['KPI', 'Indicador clave de desempeño: una medida numérica que compara el resultado real con una meta.'],
      ['Entregas a tiempo', '(Pedidos entregados en la fecha pactada ÷ pedidos totales) × 100.'],
      ['Exactitud del inventario', '(Unidades del conteo físico que coinciden con el sistema ÷ unidades totales del sistema) × 100.'],
      ['Rotación del inventario', 'Costo de la mercancía vendida ÷ inventario promedio: cuántas veces se renueva el inventario en el periodo.'],
      ['Utilización del espacio', '(Posiciones ocupadas ÷ posiciones disponibles) × 100.'],
      ['OTIF', 'On Time In Full: pedidos entregados a tiempo y completos sobre el total de pedidos.']
    ],
    practica: { tipo: 'calculo', titulo: 'Calcula los indicadores del CEDI', set: 'kpi' },
    quiz: [
      ['Un KPI sirve para…', ['Decorar el informe', 'Medir el desempeño frente a una meta y tomar decisiones', 'Reemplazar al jefe', 'Llenar formatos'], 1],
      ['Si de 80 pedidos 72 llegaron a tiempo, el indicador de entregas a tiempo es…', ['72 %', '90 %', '80 %', '8 %'], 1],
      ['La rotación del inventario se calcula como…', ['Ventas ÷ número de empleados', 'Costo de lo vendido ÷ inventario promedio', 'Inventario ÷ bodegas', 'Pedidos ÷ días'], 1],
      ['OTIF mide pedidos entregados…', ['Rápido aunque incompletos', 'A tiempo y completos', 'Con descuento', 'Solo los grandes'], 1],
      ['Si una bodega usa 450 de 500 posiciones, la utilización del espacio es…', ['50 %', '90 %', '45 %', '110 %'], 1],
      ['Un indicador por debajo de la meta debe llevar a…', ['Ocultarlo', 'Analizar la causa y proponer una acción de mejora', 'Cambiar la meta sin análisis', 'No medir más'], 1]
    ],
    cedi: 'Abajo ves tus propios indicadores calculados con las órdenes que has ejecutado en el CEDI.'
  }
];
const GUIA_IDS = GUIAS.map(g => g.id);
