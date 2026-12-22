import type { MiejscaPromotora } from "../../api/przydzialApi";

export default function WolneMiejsca({ miejsca }: { miejsca: MiejscaPromotora[] }) {
    const zWolnymi = miejsca.filter((m) => m.inzWolne > 0 || m.mgrWolne > 0);
    const sumaInz = zWolnymi.reduce((sum, m) => sum + m.inzWolne, 0);
    const sumaMgr = zWolnymi.reduce((sum, m) => sum + m.mgrWolne, 0);

    return (
        <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <h2 className="px-6 py-4 border-b border-slate-200 text-base font-bold text-slate-900">
                Wolne miejsca (I st.: {sumaInz}, II st.: {sumaMgr})
            </h2>
            {zWolnymi.length === 0 ? (
                <p className="px-6 py-5 text-sm text-slate-500">Żaden promotor nie ma wolnych miejsc.</p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="bg-slate-50 text-slate-500 text-xs border-b border-slate-100">
                                <th className="px-6 py-2.5 font-semibold">Promotor</th>
                                <th className="px-6 py-2.5 font-semibold">Katedra</th>
                                <th className="px-6 py-2.5 font-semibold">I st. (inż. / lic.)</th>
                                <th className="px-6 py-2.5 font-semibold">II st. (mgr)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {zWolnymi.map((m) => (
                                <tr key={m.promotorId}>
                                    <td className="px-6 py-3 font-medium text-slate-900">{m.promotor}</td>
                                    <td className="px-6 py-3 text-xs text-slate-600">{m.katedra}</td>
                                    <td className="px-6 py-3">
                                        <strong>{m.inzWolne}</strong> z {m.inzWszystkie}
                                    </td>
                                    <td className="px-6 py-3">
                                        <strong>{m.mgrWolne}</strong> z {m.mgrWszystkie}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}
