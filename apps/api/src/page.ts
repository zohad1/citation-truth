/** What became of a page that an answer cites. */
export type Page =
  | {
      state: 'read';
      url: string;
      title: string;
      text: string;
      /** The day of the copy, when the page is gone and the Internet Archive still had it. */
      copyFrom?: string;
    }
  /** The page is missing. `never`: the archive has not seen it either, so it may be invented. */
  | { state: 'missing'; url: string; never: boolean | null }
  | { state: 'closed'; url: string; reason: Closed };

export type Closed =
  | 'refused' // the site asks for a login, or does not answer programs
  | 'slow'
  | 'large'
  | 'format' // not a web page, a text or a PDF
  | 'empty' // no text without running the page
  | 'address' // not a public web address
  | 'unreachable';
