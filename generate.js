const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { createCanvas, loadImage } = require('canvas');
const { promisify } = require('util');
const readdir = promisify(fs.readdir);

const config = {
  baseImagePath: path.join(__dirname, 'input', 'base.png'),
  qrImagesPath: path.join(__dirname, 'input', 'qrs'),
  outputPath: path.join(__dirname, 'output'),
  qrPosition: { x: 600, y: 1600, width: 1300, height: 1300 },
  textPosition: { x: 'center', y: 3400 },
  textStyle: {
    font: '24px Montserrat',
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center'
  },
  concurrentProcesses: 5, // Número de imágenes a procesar simultáneamente
  allowedExtensions: ['.png', '.jpg', '.jpeg']
};

// Crear carpeta de salida si no existe
if (!fs.existsSync(config.outputPath)) {
  fs.mkdirSync(config.outputPath, { recursive: true });
}

// Función para validar extensiones de archivo
function isValidFile(filename) {
  const ext = path.extname(filename).toLowerCase();
  return config.allowedExtensions.includes(ext);
}

async function processSingleQR(qrFilename) {
  try {
    // Validar archivo
    if (!isValidFile(qrFilename)) {
      console.log(`Archivo ignorado (extensión no válida): ${qrFilename}`);
      return;
    }

    const qrPath = path.join(config.qrImagesPath, qrFilename);
    
    // Verificar si existe el archivo QR
    if (!fs.existsSync(qrPath)) {
      console.error(`Archivo QR no encontrado: ${qrFilename}`);
      return;
    }

    // Cargar imágenes
    const [baseImage, qrImage] = await Promise.all([
      sharp(config.baseImagePath).toBuffer(),
      sharp(qrPath).toBuffer()
    ]);

    // Crear lienzo para composición
    const baseMetadata = await sharp(baseImage).metadata();
    const canvas = createCanvas(baseMetadata.width, baseMetadata.height);
    const ctx = canvas.getContext('2d');

    // Dibujar imagen base
    ctx.drawImage(await loadImage(baseImage), 0, 0);

    // Dibujar QR en posición específica
    ctx.drawImage(
      await loadImage(qrImage),
      config.qrPosition.x,
      config.qrPosition.y,
      config.qrPosition.width,
      config.qrPosition.height
    );

    // Agregar texto (nombre del archivo QR sin extensión)
    const qrName = path.parse(qrFilename).name.replace(/_/g, ' ');
    const qrNameImage = path.parse(qrFilename).name;
    ctx.font = config.textStyle.font;
    ctx.fillStyle = config.textStyle.color;
    ctx.textAlign = config.textStyle.textAlign;
    
    const textX = config.textPosition.x === 'center' 
      ? canvas.width / 2 
      : config.textPosition.x;
    
    ctx.fillText(qrName, textX, config.textPosition.y);

    // Guardar imagen resultante
    const outputBuffer = canvas.toBuffer('image/png');
    const outputPath = path.join(config.outputPath, `output_${qrNameImage}.png`);
    
    await sharp(outputBuffer).toFile(outputPath);
    console.log(`Imagen generada: ${outputPath}`);

    return { success: true, filename: qrFilename };
  } catch (error) {
    console.error(`Error procesando ${qrFilename}:`, error.message);
    return { success: false, filename: qrFilename, error: error.message };
  }
}

// Función para procesar en lotes controlados
async function processInBatches(files, batchSize) {
  let processed = 0;
  const results = [];
  
  while (processed < files.length) {
    const batch = files.slice(processed, processed + batchSize);
    const batchResults = await Promise.all(batch.map(file => processSingleQR(file)));
    
    results.push(...batchResults);
    processed += batch.length;
    
    console.log(`Procesado lote: ${processed}/${files.length} (${Math.round((processed/files.length)*100)}%)`);
  }
  
  return results;
}

// Función principal
async function main() {
  try {
    console.log('Iniciando procesamiento de imágenes QR...');
    
    // Leer archivos QR
    const qrFiles = (await readdir(config.qrImagesPath)).filter(isValidFile);
    
    if (qrFiles.length === 0) {
      console.log('No hay imágenes QR válidas en la carpeta /input/qrs/');
      return;
    }

    console.log(`Encontradas ${qrFiles.length} imágenes QR para procesar`);
    
    // Procesar en lotes controlados
    const startTime = Date.now();
    const results = await processInBatches(qrFiles, config.concurrentProcesses);
    
    // Generar reporte
    const successful = results.filter(r => r.success).length;
    const failed = results.length - successful;
    const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);
    
    console.log('\nProcesamiento completado:');
    console.log(`- Imágenes procesadas: ${results.length}`);
    console.log(`- Exitosas: ${successful}`);
    console.log(`- Fallidas: ${failed}`);
    console.log(`- Tiempo total: ${elapsedTime} segundos`);
    
    // Guardar log de errores
    if (failed > 0) {
      const errorLog = results.filter(r => !r.success)
        .map(r => `[ERROR] ${r.filename}: ${r.error}`)
        .join('\n');
      
      fs.writeFileSync(path.join(__dirname, 'error_log.txt'), errorLog);
      console.log('\nDetalles de errores guardados en error_log.txt');
    }
    
  } catch (error) {
    console.error('Error en el proceso principal:', error);
  }
}

main();