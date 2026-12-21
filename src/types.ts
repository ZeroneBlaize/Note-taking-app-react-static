export type NoteFolder = 'Work' | 'Research' | 'Ideas' | 'Personal';

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  folder: NoteFolder;
  pinned: boolean;
  updatedAt: number;
}
