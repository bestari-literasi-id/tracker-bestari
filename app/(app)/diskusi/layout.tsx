import TabDiskusi from "@/components/diskusi/TabDiskusi";

export const metadata = { title: "Diskusi · Tracker Tim Bestari" };

export default function DiskusiLayout({ children }: LayoutProps<"/diskusi">) {
  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Diskusi</h1>
          <div className="page-sub">Ngobrol kerja, pengumuman, dan catatan rapat tim — semuanya di sini, nggak perlu WA.</div>
        </div>
      </header>
      <TabDiskusi />
      {children}
    </>
  );
}
