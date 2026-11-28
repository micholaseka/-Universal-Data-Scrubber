import { useState } from "react";

function App() {
  const [judul, setJudul] = useState("Universal Data Scrubber");

  return (
    <div>
      <h1>{judul}</h1>
      <p>Data diproses di browser Anda.</p>
      <button onClick={() => setJudul("Tombol jalan.")}>Coba</button>
    </div>
  );
}
export default App;
