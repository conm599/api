// api/proxy.js
export default async function handler(req, res) {
  // 1. 只允许 GET 和 POST
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const targetUrl = "https://anuneko.com" + req.url.replace(/^\/api\/proxy/, '');

  try {
    // 2. 准备 Headers
    const headers = new Headers();
    // 转发客户端的 headers
    for (const [key, value] of Object.entries(req.headers)) {
      if (key !== 'host') { // 不要把 vercel 的 host 发过去
        headers.set(key, value);
      }
    }
    
    // 3. 关键伪装：修改 Host 和 Referer
    headers.set('Host', 'anuneko.com');
    
    const referer = req.headers.referer;
    if (referer) {
        // 把你的 vercel 域名替换成目标域名
        headers.set('Referer', referer.replace(/https:\/\/[^\/]+/, 'https://anuneko.com'));
    }

    // 4. 发起请求
    const response = await fetch(targetUrl, {
      method: req.method,
      headers: headers,
      body: req.method !== 'GET' ? req.body : undefined,
      redirect: 'manual' // 手动处理跳转
    });

    // 5. 处理 Set-Cookie (去掉 Domain)
    const setCookie = response.headers.get('set-cookie');
    const newHeaders = {};
    
    // 复制其他 headers
    response.headers.forEach((value, key) => {
      if (key !== 'set-cookie') {
        newHeaders[key] = value;
      }
    });

    if (setCookie) {
      newHeaders['set-cookie'] = setCookie.replace(/; domain=\.[^;]+/gi, '').replace(/; domain=[^;]+/gi, '');
    }

    // 6. 返回响应
    res.status(response.status);
    Object.entries(newHeaders).forEach(([key, value]) => res.setHeader(key, value));
    
    // 如果是 HTML，可能还需要做内容替换（把 anuneko.com 替换成你的 vercel 域名）
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
        const text = await response.text();
        const modified = text.replace(/https:\/\/anuneko\.com/g, 'https://你的vercel域名.vercel.app');
        res.send(modified);
    } else {
        response.body.pipe(res);
    }

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Proxy Error' });
  }
}
