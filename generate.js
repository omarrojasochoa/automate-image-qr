const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { createCanvas, loadImage } = require('canvas');

// Configuración
const config = {
  baseImagePath: path.join(__dirname, 'input', 'base.png'),
  qrImagesPath: path.join(__dirname, 'input', 'qrs'),
  outputPath: path.join(__dirname, 'output'),
  qrPosition: { x: 100, y: 150, width: 200, height: 200 }, // Ajustar según tu imagen base
  textPosition: { x: 'center', y: 500 }, // Posición para el texto (ajustar)
  textStyle: {
    font: '12px Montserrat',
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center'
  }
};

// Crear carpeta de salida si no existe
if (!fs.existsSync(config.outputPath)) {
  fs.mkdirSync(config.outputPath, { recursive: true });
}

async function processSingleQR(qrFilename) {
  try {
    // Cargar imágenes
    const baseImage = await sharp(config.baseImagePath).toBuffer();
    const qrImage = await sharp(path.join(config.qrImagesPath, qrFilename)).toBuffer();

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
    const qrName = path.parse(qrFilename).name;
    ctx.font = config.textStyle.font;
    ctx.fillStyle = config.textStyle.color;
    ctx.textAlign = config.textStyle.textAlign;
    
    const textX = config.textPosition.x === 'center' 
      ? canvas.width / 2 
      : config.textPosition.x;
    
    ctx.fillText(qrName, textX, config.textPosition.y);

    // Guardar imagen resultante
    const outputBuffer = canvas.toBuffer('image/png');
    const outputPath = path.join(config.outputPath, `output_${qrName}.png`);
    
    await sharp(outputBuffer).toFile(outputPath);
    console.log(`Imagen generada: ${outputPath}`);

  } catch (error) {
    console.error(`Error procesando ${qrFilename}:`, error);
  }
}

// Ejecutar prueba con 1 imagen QR
(async () => {
  const qrFiles = fs.readdirSync(config.qrImagesPath);
  if (qrFiles.length > 0) {
    await processSingleQR(qrFiles[0]);
    console.log('Prueba completada. Verifica el archivo en /output/');
  } else {
    console.log('No hay imágenes QR en la carpeta /input/qrs/');
  }
})();