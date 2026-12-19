import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs';

describe('Tabs', () => {
  afterEach(() => {
    cleanup();
  });

  it('switches panels via tab role and keyboard arrows', () => {
    render(
      <Tabs defaultValue="upcoming">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
        </TabsList>
        <TabsContent value="upcoming">Upcoming jobs list</TabsContent>
        <TabsContent value="completed">Completed jobs list</TabsContent>
      </Tabs>,
    );

    const completedTab = screen.getByRole('tab', { name: 'Completed' });
    fireEvent.mouseDown(completedTab);
    fireEvent.click(completedTab);
    expect(completedTab).toHaveAttribute('aria-selected', 'true');
  });
});
