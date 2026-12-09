import { IconChevronLeft, IconLoader2 } from "@tabler/icons-react";
import type { SubsonicClient } from "../api";
import { Enter } from "../motion";
import { libraryVersion, refreshed } from "../store";
import { useResource } from "../reactive";
import { AlbumCard } from "./AlbumCard";
import { Heart } from "./Heart";

type ArtistData = Awaited<ReturnType<SubsonicClient["getArtist"]>>;

export function ArtistDetail({ client, id, onBack, onAlbum }: { client: SubsonicClient; id: string; onBack: () => void; onAlbum: (id: string) => void }) {
  const version = libraryVersion.use();
  const { data, loading, error } = useResource<readonly [string, number], ArtistData>(
    [id, version] as const,
    ([id], { value }) => refreshed(value, () => client.getArtist(id)),
  );
  return (
    <Enter o={{ y: 10 }}>
      <button className="flex items-center gap-0.5 text-accent mb-5 -ml-1" onClick={onBack}>
        <IconChevronLeft size={20} />戻る
      </button>
      {loading && !data && <IconLoader2 className="animate-spin text-white/50" />}
      {error != null && <p className="text-accent">{String(error)}</p>}
      {data && (
        <>
          <div className="flex items-center gap-3 mb-8">
            <h1 className="text-4xl font-bold">{data.artist.name}</h1>
            <Heart client={client} kind="artist" item={data.artist} always size={24} />
          </div>
          <h2 className="text-xl font-semibold mb-4">アルバム</h2>
          <div className="card-grid">
            {data.albums.map((a) => <AlbumCard key={a.id} client={client} album={a} showArtist={false} onOpen={onAlbum} />)}
          </div>
        </>
      )}
    </Enter>
  );
}
