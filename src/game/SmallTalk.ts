// Short things people say to the attendant in passing, by who says them.

/** Passers-by and customers on foot, now and then when the attendant is close. */
export const CHAT = {
  child: ['Halo, Om!', 'Permisi, Om, mau lewat.', 'Om, jaga parkir ya?', 'Asik, mau jajan dulu!', 'Aku baru pulang sekolah, Om.', 'Dadah, Om!'],
  adult: ['Permisi, Bang.', 'Misi, Bang, numpang lewat.', 'Rame ya, Bang, hari ini?', 'Semangat kerjanya, Bang!', 'Hati-hati, Bang, banyak motor.', 'Mari, Bang, duluan ya.'],
  elder: ['Permisi ya, Nak.', 'Semangat kerjanya, Nak.', 'Hati-hati di jalan, Nak.', 'Aduh, pinggang saya pegal.', 'Dulu di sini masih sepi, Nak.', 'Jalannya pelan-pelan saja ya.'],
  officer: ['Tertib ya, parkirnya.', 'Aman, Bang?'],
} as const;

/** A driver waiting to be shown a bay. */
export const ASK = ['Bang, parkir di mana?', 'Masih ada tempat, Bang?', 'Bang, tolong arahin ya.'];

/** A driver paying. */
export const PAY = ['Ini uangnya, Bang.', 'Makasih ya, Bang.', 'Makasih sudah dijagain, Bang.', 'Pas ya, Bang, uangnya.'];

export const THANKS = 'Terima kasih sudah beli';

/** The cashier of a minimarket: as the attendant comes in, while somebody pays, and after. */
export const TILL = {
  welcome: ['Selamat datang, selamat belanja!', 'Halo, Kak, silakan dipilih.'],
  serve: ['Ada tambahan lagi, Kak?', 'Pakai kantong belanja, Kak?', 'Sudah semua, Kak?'],
  bye: ['Terima kasih, selamat datang kembali!', 'Ini kembaliannya, terima kasih ya, Kak.'],
};
