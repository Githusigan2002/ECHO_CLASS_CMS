const net = require('node:net');
const { once } = require('node:events');
// A loopback-only SMTP receiver. Mail stays in memory; no external delivery/logging.
async function smtpInbox() {
  const messages = [], sockets = new Set();
  let rejectDelivery = false;
  const server = net.createServer(socket => {
    sockets.add(socket); socket.on('close', () => sockets.delete(socket));
    socket.setEncoding('utf8'); socket.write('220 local-test-inbox ESMTP\r\n');
    let buffer = '', inData = false, lines = [], recipient = '';
    socket.on('data', chunk => {
      buffer += chunk;
      while (buffer.includes('\r\n')) {
        const end = buffer.indexOf('\r\n'), line = buffer.slice(0, end); buffer = buffer.slice(end + 2);
        if (inData) {
          if (line === '.') { messages.push({ recipient, text: lines.join('\n') }); lines = []; inData = false; socket.write('250 accepted\r\n'); }
          else lines.push(line.replace(/^\.\./, '.'));
        } else if (/^(EHLO|HELO)/i.test(line)) socket.write('250 local-test-inbox\r\n');
        else if (/^MAIL FROM:/i.test(line)) socket.write('250 sender accepted\r\n');
        else if (/^RCPT TO:/i.test(line)) { recipient = line.match(/<([^>]+)>/)?.[1] || ''; socket.write(rejectDelivery ? '550 test rejection\r\n' : '250 recipient accepted\r\n'); }
        else if (/^DATA$/i.test(line)) { inData = true; socket.write('354 send message\r\n'); }
        else if (/^QUIT$/i.test(line)) socket.end('221 bye\r\n');
        else if (/^(NOOP|RSET)/i.test(line)) socket.write('250 ok\r\n');
        else socket.write('502 unsupported\r\n');
      }
    });
    socket.on('error', () => {});
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  return { messages, port: server.address().port, reject(value) { rejectDelivery = value; }, async close() { for (const socket of sockets) socket.destroy(); await new Promise(resolve => server.close(resolve)); } };
}
module.exports = { smtpInbox };
