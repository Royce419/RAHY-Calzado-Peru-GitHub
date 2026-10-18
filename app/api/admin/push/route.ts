import {pushHandlers} from '../../../../lib/team-push-api';
import {pushRecipient} from '../../../../lib/push-recipient';
const handlers=pushHandlers(request=>pushRecipient(request));
export const GET=handlers.GET;
export const POST=handlers.POST;
export const DELETE=handlers.DELETE;
