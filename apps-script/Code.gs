/**
 * Heka · puerta privada a Google Sheets, Drive y Gmail.
 * Solo la llama el servidor de Heka (POST con secreto). No consulta Heka ni Firestore.
 *
 * Configuración: Proyecto > Configuración > Propiedades del script (ver PROPIEDADES).
 * Implementación: Aplicación web · Ejecutar como: yo · Acceso: cualquier usuario.
 */
var PROPIEDADES = [
  'API_SECRET', 'SHEET_HEKA', 'SHEET_ALIADOS', 'SHEET_SUMINISTROS',
  'PLANTILLA_RECOGIDA_SERVI', 'PLANTILLA_SUMINISTRO_INTER', 'PLANTILLA_SUMINISTRO_SERVI',
  'CARPETA_RECOGIDAS', 'CARPETA_SUMINISTROS',
  'CORREOS_INTER', 'CORREOS_SERVI', 'CORREO_COPIA', 'NIT_CLIENTE', 'NOMBRE_CLIENTE'
];

var ZONA = 'America/Bogota';

function prop(nombre) {
  var valor = PropertiesService.getScriptProperties().getProperty(nombre);
  if (!valor) throw new Error('Falta la propiedad ' + nombre);
  return valor;
}

/** Ejecutar una vez a mano: avisa qué falta y pide los permisos. */
function verificarConfiguracion() {
  var actuales = PropertiesService.getScriptProperties().getProperties();
  var faltan = PROPIEDADES.filter(function (n) { return !actuales[n]; });
  Logger.log(faltan.length ? 'Faltan: ' + faltan.join(', ') : 'Configuración completa');
  if (faltan.length) return;
  ['SHEET_HEKA', 'SHEET_ALIADOS', 'SHEET_SUMINISTROS', 'PLANTILLA_RECOGIDA_SERVI',
    'PLANTILLA_SUMINISTRO_INTER', 'PLANTILLA_SUMINISTRO_SERVI'].forEach(function (n) { DriveApp.getFileById(prop(n)); });
  DriveApp.getFolderById(prop('CARPETA_RECOGIDAS'));
  DriveApp.getFolderById(prop('CARPETA_SUMINISTROS'));
  Logger.log('Acceso a Drive correcto. Cupo de correo restante: ' + MailApp.getRemainingDailyQuota());
}

function doPost(e) {
  try {
    var pedido = JSON.parse(e.postData.contents);
    if (!secretoValido(pedido.secret)) return responder({ ok: false, error: 'No autorizado' });
    var acciones = {
      'notices': avisos,
      'pickups.list': listarRecogidas,
      'pickups.create': crearRecogida,
      'supplies.list': listarSuministros,
      'supplies.create': crearSuministro
    };
    if (!Object.prototype.hasOwnProperty.call(acciones, pedido.action)) return responder({ ok: false, error: 'Acción desconocida' });
    return responder(acciones[pedido.action](pedido.data || {}));
  } catch (error) {
    console.error(error);
    return responder({ ok: false, error: 'Error interno del almacenamiento' });
  }
}

function responder(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}

function secretoValido(recibido) {
  var huella = function (v) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(v))); };
  var secreto = prop('API_SECRET');
  return secreto.length >= 32 && huella(recibido) === huella(secreto);
}

// ---------- utilidades ----------
function texto(v) { return v === null || v === undefined ? '' : String(v).trim(); }
/** Evita que un texto del usuario se ejecute como fórmula en la hoja. */
function celda(v) { return typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v; }
function html(v) {
  return texto(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}
function fechaIso(v) { return v instanceof Date ? v.toISOString() : texto(v); }
function nuevoRadicado() { return String(Date.now()).slice(-6) + Math.floor(Math.random() * 1000); }
function filas(idHoja, nombre) {
  var hoja = SpreadsheetApp.openById(idHoja).getSheetByName(nombre);
  if (!hoja) throw new Error('No existe la hoja ' + nombre);
  return hoja.getDataRange().getValues().slice(1);
}
function agregar(idHoja, nombre, fila) {
  var hoja = SpreadsheetApp.openById(idHoja).getSheetByName(nombre);
  if (!hoja) throw new Error('No existe la hoja ' + nombre);
  hoja.appendRow(fila.map(celda));
}
function conBloqueo(tarea) {
  var bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(20000);
  try { return tarea(); } finally { bloqueo.releaseLock(); }
}
/** La fila es de la cuenta si coincide su documento, su centro de costo o su correo. `conteo` solo suma cantidades. */
function esDeLaCuenta(cuenta, documento, seller, email, conteo) {
  var numeros = function (v) { return texto(v).replace(/\D/g, ''); };
  var minuscula = function (v) { return texto(v).toLowerCase(); };
  var porDocumento = !!numeros(cuenta.cedula) && numeros(documento) === numeros(cuenta.cedula);
  var porCentro = !!texto(cuenta.center) && minuscula(seller) === minuscula(cuenta.center);
  var porCorreo = !!texto(cuenta.email) && minuscula(email) === minuscula(cuenta.email);
  conteo.revisadas++;
  if (porDocumento) conteo.porDocumento++;
  if (porCentro) conteo.porCentro++;
  if (porCorreo) conteo.porCorreo++;
  return porDocumento || porCentro || porCorreo;
}

function nuevoConteo() { return { revisadas: 0, porDocumento: 0, porCentro: 0, porCorreo: 0, hojasFaltantes: [] }; }

// ---------- consultas ----------
function avisos() {
  var imagenes = filas(prop('SHEET_ALIADOS'), 'NOTIFICACIONES')
    .map(function (f) { return texto(f[0]); })
    .filter(function (u) { return u.indexOf('https://') === 0; });
  return { ok: true, imagenes: imagenes };
}

/** Columnas (base 0) de cada hoja de recogidas. */
var COLUMNAS = {
  'RECOGIDAS': { documento: 1, email: 2, ciudad: 3, seller: 6, direccion: 7, radicado: 10, estado: 11 },
  'LOGISTICA PROPIA HEKA': { documento: 1, email: 2, ciudad: 3, seller: 6, direccion: 7, radicado: 10, estado: 11 },
  'INTER RAPIDISIMO': { email: 2, ciudad: 3, seller: 5, direccion: 6, radicado: 9, estado: 11 },
  'COORDINADORA': { email: 1, ciudad: 2, seller: 4, direccion: 5, radicado: 8, estado: 10 },
  'SERVIENTREGA': { email: 1, ciudad: 2, seller: 4, direccion: 5, radicado: 8, estado: 10 },
  'TCC': { email: 1, ciudad: 2, seller: 4, direccion: 5, radicado: 8, estado: 10 }
};

function idHojaRecogida(nombre) {
  return prop(nombre === 'RECOGIDAS' || nombre === 'LOGISTICA PROPIA HEKA' ? 'SHEET_HEKA' : 'SHEET_ALIADOS');
}

function listarRecogidas(cuenta) {
  var salida = [];
  var conteo = nuevoConteo();
  Object.keys(COLUMNAS).forEach(function (nombre) {
    var c = COLUMNAS[nombre];
    var libro = SpreadsheetApp.openById(idHojaRecogida(nombre));
    // Una pestaña que no exista no debe dejar sin historial a las demás.
    if (!libro.getSheetByName(nombre)) return conteo.hojasFaltantes.push(nombre);
    filas(idHojaRecogida(nombre), nombre).forEach(function (f) {
      if (!texto(f[c.radicado])) return;
      if (!esDeLaCuenta(cuenta, c.documento === undefined ? '' : f[c.documento], f[c.seller], f[c.email], conteo)) return;
      salida.push({ fecha: fechaIso(f[0]), radicado: texto(f[c.radicado]), aliado: nombre, ciudad: texto(f[c.ciudad]),
        direccion: texto(f[c.direccion]), estado: texto(f[c.estado]) || 'Pendiente' });
    });
  });
  salida.sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });
  return { ok: true, rows: salida.slice(0, 300), conteo: conteo };
}

function listarSuministros(cuenta) {
  var conteo = nuevoConteo();
  var salida = filas(prop('SHEET_SUMINISTROS'), 'Suministros')
    .filter(function (f) { return texto(f[12]) && esDeLaCuenta(cuenta, f[2], f[3], f[1], conteo); })
    .map(function (f) {
      return { fecha: fechaIso(f[0]), radicado: texto(f[12]), aliado: texto(f[6]), tipoInsumo: texto(f[10]),
        ciudad: texto(f[7]), cantidad: texto(f[11]), estado: texto(f[13]) || 'Pendiente', guia: texto(f[14]) || 'Pendiente' };
    });
  salida.sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });
  return { ok: true, rows: salida.slice(0, 300), conteo: conteo };
}

// ---------- recogidas ----------
function crearRecogida(p) {
  if (['SERVIENTREGA', 'INTER RAPIDISIMO', 'TCC', 'COORDINADORA'].indexOf(p.aliado) < 0) return { ok: false, error: 'Aliado no válido' };
  var radicado = nuevoRadicado();
  var ahora = new Date();
  var direccion = p.barrio ? p.direccion + ', ' + p.barrio : p.direccion;

  conBloqueo(function () {
    var fila = p.aliado === 'INTER RAPIDISIMO'
      ? [ahora, p.interCode, p.email, p.ciudad, p.nombre, p.seller, direccion, p.celular, p.cantidad, radicado, '', 'Asignada']
      : [ahora, p.email, p.ciudad, p.nombre, p.seller, direccion, p.celular, p.cantidad, radicado, '', 'En Proceso de Asignar'];
    agregar(prop('SHEET_ALIADOS'), p.aliado, fila);
  });

  // La solicitud ya quedó guardada: un fallo de correo no la anula.
  try {
    enviar(p.email, '', '🚚 Gestión Recogidas - Solicitud Confirmada #' + radicado, 'Gestión Recogidas',
      plantilla('Gestión Recogidas 🚚', 'Hola ' + p.nombre + ', tu solicitud fue creada exitosamente. Nos pondremos en contacto para coordinar la recogida.',
        [['Radicado', '#' + radicado], ['Aliado Logístico', p.aliado], ['Fecha de Solicitud', fechaLarga(ahora)]]));
    if (p.aliado === 'INTER RAPIDISIMO') {
      enviar(prop('CORREOS_INTER'), prop('CORREO_COPIA'), '📢 Solicitud de Recogida Urgente - Inter Rapidísimo #' + radicado, 'Gestión Recogidas Inter',
        plantilla('Solicitud de Recogida Urgente', 'Cordial saludo, solicito de su amable colaboración con la gestión de recogida urgente para nuestro cliente.',
          datosRecogida(p, [['ID RECOGIDA', radicado], ['ID Sucursal', p.interCode || 'N/A']]).concat([['Tipo Empaque', 'Paquete'], ['Horario', '4:00 PM - 5:30 PM']])));
    } else if (p.aliado === 'SERVIENTREGA') {
      var adjunto = excel(prop('PLANTILLA_RECOGIDA_SERVI'), prop('CARPETA_RECOGIDAS'), 'FORMATO RECOLECCION ' + (p.seller || 'DESCONOCIDO') + ' - #' + radicado,
        { C10: p.nombre, C11: direccion, C12: p.celular, C13: p.ciudad });
      enviar(prop('CORREOS_SERVI'), prop('CORREO_COPIA'), '📢 Solicitud de Recogida - Servientrega #' + radicado, 'Gestión Recogidas Servientrega',
        plantilla('Solicitud de Recogida', 'Cordial saludo, solicito de su amable colaboración con la gestión de recogida para nuestro cliente.', datosRecogida(p, [])), adjunto);
    }
  } catch (error) {
    console.error('Recogida ' + radicado + ' guardada, falló el correo o el formato: ' + error);
    return { ok: true, radicado: radicado, aviso: 'Solicitud guardada, pero no se pudo enviar el correo. Escríbenos con tu radicado.' };
  }
  return { ok: true, radicado: radicado };
}

function datosRecogida(p, primero) {
  return primero.concat([['NIT Cliente', prop('NIT_CLIENTE')], ['Nombre Cliente', prop('NOMBRE_CLIENTE')], ['Ciudad', p.ciudad],
    ['Dirección', p.direccion], ['Barrio', p.barrio || 'N/A'], ['Contacto', p.nombre], ['# Contacto', p.celular], ['Cantidad Envíos', p.cantidad]]);
}

// ---------- suministros ----------
function crearSuministro(p) {
  if (['SERVIENTREGA', 'INTER RAPIDISIMO'].indexOf(p.aliado) < 0) return { ok: false, error: 'Aliado no válido' };
  if (!texto(p.seller)) return { ok: false, error: 'Tu cuenta no tiene centro de costo' };
  var radicado = nuevoRadicado();
  var ahora = new Date();
  var mes = Utilities.formatDate(ahora, ZONA, 'yyyy-MM');

  var repetida = conBloqueo(function () {
    var ya = filas(prop('SHEET_SUMINISTROS'), 'Suministros').some(function (f) {
      // El cupo es del centro de costo: una solicitud por centro (o documento), aliado y mes.
      return (texto(f[2]) === p.cedula || texto(f[3]) === p.seller) && texto(f[6]) === p.aliado &&
        f[0] instanceof Date && Utilities.formatDate(f[0], ZONA, 'yyyy-MM') === mes;
    });
    if (!ya) {
      agregar(prop('SHEET_SUMINISTROS'), 'Suministros', [ahora, p.email, p.cedula, p.seller, p.nombre,
        p.aliado === 'INTER RAPIDISIMO' ? p.interCode || '0' : '0', p.aliado, p.ciudad, p.direccion, p.celular,
        p.tipoInsumo, p.cantidad, radicado, 'En Alistamiento', 'Pendiente']);
    }
    return ya;
  });
  if (repetida) return { ok: false, error: 'Ya hiciste una solicitud de suministros con ' + p.aliado + ' este mes. Solo se permite una por transportadora.' };

  try {
    enviar(p.email, '', '📦 Gestión Suministros - Solicitud Confirmada #' + radicado, 'Gestión Suministros',
      plantilla('Gestión Suministros 📦', 'Hola ' + p.nombre + ', tu solicitud de suministros fue creada. Iniciaremos el alistamiento y despacho.',
        [['Radicado', '#' + radicado], ['Aliado Logístico', p.aliado], ['Tipo de Insumo', p.tipoInsumo], ['Cantidad', p.cantidad], ['Fecha', fechaLarga(ahora)]]));

    var inter = p.aliado === 'INTER RAPIDISIMO';
    var partes = p.ciudad.split(' / ');
    var celdas = inter
      ? { A7: p.interCode || 'SIN CODIGO', B7: p.direccion, C7: p.ciudad, F7: p.cantidad }
      : { A9: Utilities.formatDate(ahora, ZONA, 'dd/MM/yyyy HH:mm'), B9: partes[0], C9: partes[1] || '', F9: p.direccion, G9: p.celular,
          H9: p.tipoInsumo === 'PORTA GUIA UN BOLSILLO' ? p.cantidad : '',
          I9: p.tipoInsumo === 'PAPEL CARTA MICROPERFORADO 3 PARTES' ? Math.ceil(p.cantidad / 500) : '' };
    var adjunto = excel(prop(inter ? 'PLANTILLA_SUMINISTRO_INTER' : 'PLANTILLA_SUMINISTRO_SERVI'), prop('CARPETA_SUMINISTROS'),
      'SOLICITUD SUMINISTROS ' + p.aliado + ' ' + (p.seller || 'DESCONOCIDO') + ' - #' + radicado, celdas);
    enviar(prop(inter ? 'CORREOS_INTER' : 'CORREOS_SERVI'), prop('CORREO_COPIA'),
      '📦 Solicitud de Suministros - ' + (inter ? 'Inter Rapidísimo' : 'Servientrega') + ' #' + radicado, 'Gestión Suministros',
      plantilla('Solicitud de Suministros', 'Cordial saludo, solicito de su amable colaboración el suministro para nuestro aliado. Se adjunta el documento Excel.',
        [['NIT Cliente', prop('NIT_CLIENTE')], ['Nombre Cliente', prop('NOMBRE_CLIENTE')], ['Aliado', p.aliado], ['ID Sucursal / Cód', p.interCode || 'N/A'],
          ['Ciudad', p.ciudad], ['Dirección', p.direccion], ['Contacto', p.nombre], ['Celular', p.celular], ['Tipo Insumo', p.tipoInsumo], ['Cantidad', p.cantidad]]), adjunto);
  } catch (error) {
    console.error('Suministro ' + radicado + ' guardado, falló el correo o el formato: ' + error);
    return { ok: true, radicado: radicado, aviso: 'Solicitud guardada, pero no se pudo enviar el correo. Escríbenos con tu radicado.' };
  }
  return { ok: true, radicado: radicado };
}

// ---------- Drive y correo ----------
function excel(idPlantilla, idCarpeta, nombre, celdas) {
  var copia = DriveApp.getFileById(idPlantilla).makeCopy(nombre, DriveApp.getFolderById(idCarpeta));
  var hoja = SpreadsheetApp.openById(copia.getId()).getSheets()[0];
  Object.keys(celdas).forEach(function (rango) { hoja.getRange(rango).setValue(celda(celdas[rango])); });
  SpreadsheetApp.flush();
  var respuesta = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + copia.getId() + '/export?format=xlsx',
    { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
  return respuesta.getBlob().setName(nombre + '.xlsx');
}

function fechaLarga(fecha) { return Utilities.formatDate(fecha, ZONA, 'dd/MM/yyyy HH:mm'); }

function plantilla(titulo, intro, datos) {
  var lineas = datos.map(function (d) {
    return '<tr><td style="padding:6px 12px 6px 0;font-weight:bold;color:#555">' + html(d[0]) + '</td><td style="padding:6px 0">' + html(d[1]) + '</td></tr>';
  }).join('');
  return {
    texto: intro + '\n\n' + datos.map(function (d) { return d[0] + ': ' + d[1]; }).join('\n'),
    html: '<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#333">' +
      '<div style="background:#212529;padding:20px;text-align:center"><h1 style="margin:0;color:#FDB813;font-size:24px">' + html(titulo) + '</h1></div>' +
      '<div style="padding:28px;border:1px solid #e0e0e0"><p>' + html(intro) + '</p><table>' + lineas + '</table>' +
      '<p style="font-size:12px;color:#888;margin-top:28px">Heka Entrega · Mensaje automático, no responder.</p></div></div>'
  };
}

function enviar(para, copia, asunto, remitente, contenido, adjunto) {
  MailApp.sendEmail({ to: para, cc: copia, subject: asunto, name: remitente, body: contenido.texto, htmlBody: contenido.html,
    attachments: adjunto ? [adjunto] : [] });
}
