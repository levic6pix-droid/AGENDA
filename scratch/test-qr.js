const QRCode = require('qrcode');
QRCode.toDataURL('test', (err, url) => {
    if (err) console.error(err);
    else console.log('QR Code DataURL generated successfully:', url.substring(0, 50) + '...');
});
