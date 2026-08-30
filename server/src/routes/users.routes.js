import { Router }           from 'express';
import { usersController }  from '../controllers/users.controller.js';
import { verifyJWT }        from '../middleware/verifyJWT.js';
import { checkRole }        from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);
router.use(checkRole('parametres', 'write'));

router.get('/',        usersController.index);
router.post('/',       usersController.create);
router.put('/:id',     usersController.update);
router.delete('/:id',  usersController.remove);

export default router;
