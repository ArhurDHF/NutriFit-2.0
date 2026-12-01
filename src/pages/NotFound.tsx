import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';

const NotFound = () => (
  <div className="flex flex-col items-center justify-center py-24 text-center">
    <Compass className="mb-4 h-14 w-14 text-muted-foreground" />
    <h1 className="text-4xl font-bold">404</h1>
    <p className="mb-6 mt-2 text-muted-foreground">Ops! Página não encontrada.</p>
    <Button asChild>
      <Link to="/">Voltar para o início</Link>
    </Button>
  </div>
);

export default NotFound;
