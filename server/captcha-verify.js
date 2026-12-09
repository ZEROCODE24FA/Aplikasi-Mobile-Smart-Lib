const SITEVERIFY_URL = "https://www.google.com/recaptcha/api/siteverify"

export async function verifyRecaptchaToken(token, remoteIp = "") {
    const secretKey = (process.env.RECAPTCHA_SECRET_KEY || "").trim()

    if (!secretKey) {
        return {
            ok: false,
            status: 500,
            message: "RECAPTCHA_SECRET_KEY belum dikonfigurasi di server.",
        }
    }

    if (!token || typeof token !== "string" || !token.trim()) {
        return {
            ok: false,
            status: 400,
            message: "Verifikasi CAPTCHA wajib diisi.",
        }
    }

    try {
        const params = new URLSearchParams()
        params.append("secret", secretKey)
        params.append("response", token.trim())
        if (remoteIp) {
            params.append("remoteip", remoteIp)
        }

        const res = await fetch(SITEVERIFY_URL, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: params.toString(),
        })

        if (!res.ok) {
            return {
                ok: false,
                status: 502,
                message: "Gagal menghubungi layanan verifikasi CAPTCHA.",
            }
        }

        const data = await res.json()
        if (!data.success) {
            return {
                ok: false,
                status: 400,
                message: "Verifikasi CAPTCHA tidak valid atau sudah kedaluwarsa.",
            }
        }

        return { ok: true, status: 200, message: "OK" }
    } catch {
        return {
            ok: false,
            status: 502,
            message: "Terjadi kesalahan jaringan saat memverifikasi CAPTCHA.",
        }
    }
}