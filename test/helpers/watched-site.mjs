import http from 'node:http';

const html = body => ({ type: 'text/html; charset=utf-8', body: `<html><body>${body}</body></html>` });

export async function startWatchedSite(port) {
  const site = { url: `http://127.0.0.1:${port}`, pages: {}, asked: [] };
  site.show = (address, body, more = {}) => {
    site.pages[address] = { ...html(body), ...more };
    return site.url + address;
  };
  const server = http.createServer((request, response) => {
    site.asked.push(request.url);
    const page = site.pages[request.url];
    if (!page) return response.writeHead(404).end('gone');
    if (page.drop) return response.destroy();
    if (page.location) return response.writeHead(302, { location: page.location }).end();
    response.writeHead(page.status || 200, { 'content-type': page.type });
    return response.end(page.body);
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  site.stop = () => {
    server.closeAllConnections();
    server.close();
  };
  return site;
}
