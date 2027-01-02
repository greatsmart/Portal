import { formOpened } from '@/lib/human';

/** Two hidden fields that help the server tell a person from a script. */
export const HumanFields = () => (
  <>
    <input type="hidden" name="opened" value={formOpened()} />
    <div className="trap" aria-hidden="true"><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
  </>
);
