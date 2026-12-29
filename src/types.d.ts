declare module 'js-aruco2/src/aruco.js' {
  export const AR: {
    Dictionary: new (name: string) => { codeList: string[] };
    Detector: new (config: { dictionaryName: string }) => {
      detect(image: ImageData): { id: number; hammingDistance: number; corners: { x: number; y: number }[] }[];
    };
  };
}
