// Receives the contact form and emails it to the site owner through Resend.
//
// Needs one environment variable in Vercel: RESEND_API_KEY.
// Optional: CONTACT_TO (where messages go) and CONTACT_FROM (sender address,
// once a domain is verified in Resend). Until the key is set this answers 503,
// and the form opens the visitor's own email app instead.

const oneLine = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'method_not_allowed' });
    }

    let body;
    try { body = req.body; } catch { body = null; }   // Vercel throws here on broken JSON
    if (!body || typeof body !== 'object') return res.status(400).json({ error: 'invalid' });

    // Real visitors never see this field, so only bots fill it in
    if (body.website) return res.status(200).json({ ok: true });

    const name = oneLine(body.name, 100);
    const email = oneLine(body.email, 200);
    const topic = oneLine(body.topic, 60) || 'Message';
    const message = String(body.message || '').trim().slice(0, 5000);
    if (!name || !message || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email)) {
        return res.status(400).json({ error: 'invalid' });
    }

    const key = process.env.RESEND_API_KEY;
    if (!key) return res.status(503).json({ error: 'not_configured' });

    try {
        const sent = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                from: process.env.CONTACT_FROM || 'Website contact form <onboarding@resend.dev>',
                to: [process.env.CONTACT_TO || 's.theiven13@gmail.com'],
                reply_to: email,
                subject: `${topic}: message from ${name}`,
                text: `${message}\n\nFrom: ${name}\nEmail: ${email}\nTopic: ${topic}`,
            }),
            signal: AbortSignal.timeout(10000),
        });
        if (!sent.ok) {
            console.error('Resend refused the email:', sent.status, await sent.text());
            return res.status(502).json({ error: 'send_failed' });
        }
    } catch (err) {
        console.error('Could not reach Resend:', err);
        return res.status(502).json({ error: 'send_failed' });
    }
    return res.status(200).json({ ok: true });
};
