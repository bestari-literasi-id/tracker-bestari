"use client";

/** Buka dialog cetak browser — pilih "Simpan sebagai PDF" untuk mengunduh. */
export default function TombolCetak() {
  return (
    <button type="button" className="btn-garis no-print" onClick={() => window.print()}>
      Unduh / cetak PDF
    </button>
  );
}
