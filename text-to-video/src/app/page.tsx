import dynamic from 'next/dynamic';

const VideoGenerator = dynamic(() => import('../components/VideoGenerator'), { ssr: false });

export default function Page() {
  return (
    <main className="min-h-screen">
      <VideoGenerator />
    </main>
  );
}
