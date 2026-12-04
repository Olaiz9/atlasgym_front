// ---------- Helpers de WhatsApp ----------
export function mensajePagoTemplate(nombre: string, plan: string, monto: string, cantidadMeses: number = 1) {
  const montoFmt = monto ? `$${Number(monto).toLocaleString("es-AR")}` : "$0";
  const sufijoMeses = cantidadMeses > 1 ? ` (${cantidadMeses} meses)` : "";
  return `Hola ${nombre || "!"}! ✅ Registramos tu pago de ${montoFmt} correspondiente al plan ${plan || "tu plan"}${sufijoMeses} en ATLAS. ¡Gracias por seguir entrenando con nosotros! 💪`;
}

export function mensajeBienvenidaTemplate(nombre: string, usuario: string, password: string) {
  return `Hola ${nombre || "!"}! 🎉 Ya sos parte de ATLAS. Estos son tus datos de acceso a la app:\n\nUsuario: ${usuario || "-"}\nContraseña: ${password || "-"}\n\nPor seguridad te recomendamos cambiarla apenas ingreses. ¡Nos vemos en el gym! 💪`;
}

export function generarPassword() {
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  const symbols = "!@#$%&*";
  const all = lower + upper + digits + symbols;

  const rnd = new Uint8Array(10);
  crypto.getRandomValues(rnd);

  const chars = [
    upper[rnd[0] % upper.length],
    lower[rnd[1] % lower.length],
    digits[rnd[2] % digits.length],
    symbols[rnd[3] % symbols.length],
    ...Array.from(rnd.slice(4), (b) => all[b % all.length]),
  ];

  const shuffleBytes = new Uint8Array(chars.length);
  crypto.getRandomValues(shuffleBytes);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = shuffleBytes[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join("");
}
