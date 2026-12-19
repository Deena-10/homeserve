import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from './card';

describe('Card', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders card structure with title, description, content, and footer', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>AC Inspection</CardTitle>
          <CardDescription>Full cooling unit check</CardDescription>
        </CardHeader>
        <CardContent>Details here</CardContent>
        <CardFooter>Book now</CardFooter>
      </Card>,
    );
    expect(
      screen.getByRole('heading', { name: 'AC Inspection' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Full cooling unit check')).toBeInTheDocument();
    expect(screen.getByText('Details here')).toBeInTheDocument();
    expect(screen.getByText('Book now')).toBeInTheDocument();
  });
});
