/** Kerangka abu-abu berkedip selama data halaman dimuat, supaya tidak terasa "nge-freeze". */
export default function Memuat() {
  return (
    <div className="skel-wrap" aria-busy="true" aria-live="polite">
      <span className="sr-only">Memuat halaman…</span>
      <div className="skel-head">
        <div>
          <div className="skel" style={{ width: 120, height: 12 }} />
          <div className="skel" style={{ width: 260, height: 28, marginTop: 10 }} />
          <div className="skel" style={{ width: 340, maxWidth: "70vw", height: 12, marginTop: 10 }} />
        </div>
        <div className="skel" style={{ width: 130, height: 42, borderRadius: 12 }} />
      </div>
      <div className="skel-grid4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card skel-card">
            <div className="skel" style={{ width: "60%", height: 12 }} />
            <div className="skel" style={{ width: 48, height: 26, marginTop: 12 }} />
            <div className="skel" style={{ width: "80%", height: 10, marginTop: 12 }} />
          </div>
        ))}
      </div>
      <div className="skel-grid2">
        {[0, 1].map((i) => (
          <div key={i} className="card skel-card">
            <div className="skel" style={{ width: 180, height: 16 }} />
            {[0, 1, 2, 3].map((j) => (
              <div key={j} className="skel-baris">
                <div className="skel" style={{ width: 36, height: 36, borderRadius: 99 }} />
                <div style={{ flex: 1 }}>
                  <div className="skel" style={{ width: "70%", height: 12 }} />
                  <div className="skel" style={{ width: "40%", height: 10, marginTop: 8 }} />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
