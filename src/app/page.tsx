import Link from "next/link";

export default function Home() {
  return (
    <main className="band home">
      <div>
        <h1>VILAFINCAS</h1>
        <p>La nueva web está en construcción.</p>
        <Link className="btn link" href="/vender">¿Quieres vender tu vivienda?</Link>
      </div>
    </main>
  );
}
