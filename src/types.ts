export type ModelType = 'glb' | 'fbx';

export interface FolderItem {
  id: string;
  name: string;
  parentId?: string | null;
  isCollapsed?: boolean;
  createdAt: number;
}

export interface FileItem {
  id: string;
  name: string;
  size: number;
  type: ModelType;
  url: string; // Object URL for blob, or custom URL for demos
  isDemo?: boolean;
  demoType?: 'sphere' | 'torus' | 'frog';
  folderId?: string | null; // Belongs to a folder in left sidebar
  createdAt: number;
}

export type ViewMode = 'shaded' | 'wireframe' | 'vertices' | 'shaded+wireframe' | 'all';

export type CameraAngle = 'perspective' | 'front' | 'side' | 'top';

export interface MovementSettings {
  autoRotateEnabled: boolean;
  autoRotateAxis: 'x' | 'y' | 'z';
  autoRotateSpeed: number;
  showCoordinateSystem: boolean;
  lfoEnabled: boolean;
  lfoFrequency: number;
  lfoAmplitude: number;
}

export interface ModelTransform {
  scale: number;
  position: {
    x: number;
    y: number;
    z: number;
  };
  rotation: {
    x: number;
    y: number;
    z: number;
  };
}
