const escape = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

const layout = (title: string, body: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<style>
  body { font-family: system-ui, sans-serif; background: #f4f4f5; display: grid; place-items: center; min-height: 100vh; margin: 0; color: #18181b; }
  .card { background: #fff; padding: 32px; border-radius: 16px; width: min(380px, 90vw); box-shadow: 0 10px 30px rgba(0,0,0,.06); }
  h1 { font-size: 20px; margin: 0 0 4px; }
  p { color: #52525b; line-height: 1.5; }
  .price { font-size: 32px; font-weight: 700; margin: 16px 0; }
  .tag { display: inline-block; font-size: 12px; background: #fef3c7; color: #92400e; padding: 2px 8px; border-radius: 99px; }
  button, a.button { display: block; width: 100%; box-sizing: border-box; text-align: center; padding: 12px; border-radius: 10px; border: 0; font-size: 15px; cursor: pointer; text-decoration: none; margin-top: 10px; }
  .primary { background: #4f46e5; color: #fff; }
  .ghost { background: #f4f4f5; color: #18181b; }
</style>
</head>
<body><div class="card">${body}</div></body>
</html>`

export function checkoutPage(input: { session: string; planName: string; price: string; cancelUrl: string }) {
  return layout(
    'Test checkout',
    `<span class="tag">test mode</span>
     <h1>${escape(input.planName)}</h1>
     <div class="price">${escape(input.price)}</div>
     <p>This is the mock payment provider. Nothing is charged. Switch PAYMENT_PROVIDER to stripe when you are ready.</p>
     <form method="post" action="/billing/mock/checkout/${escape(input.session)}">
       <button class="primary" type="submit">Pay</button>
     </form>
     <a class="button ghost" href="${escape(input.cancelUrl)}">Cancel</a>`,
  )
}

export function returnPage(status: string) {
  const ok = status === 'success'
  return layout(
    ok ? 'Payment complete' : 'Payment canceled',
    `<h1>${ok ? 'You are all set' : 'Payment canceled'}</h1>
     <p>${ok ? 'Your subscription is active. You can close this page and go back to the app.' : 'No worries, nothing was charged. You can close this page.'}</p>`,
  )
}

export function formatPrice(cents: number, currency: string, interval: string) {
  const amount = new Intl.NumberFormat('en', { style: 'currency', currency }).format(cents / 100)
  return `${amount} / ${interval}`
}
